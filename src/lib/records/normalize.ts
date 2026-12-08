/**
 * 수시KOK 내신 성적 정규화
 *
 * 학생 템플릿(student-record-template.xlsx)과 NEIS/관리자 업로드 양식이
 * 서로 다르므로, 두 파일 모두를 아래 단일 레코드 형태로 변환한다.
 * 화면 표시(내신 성적 직접 입력, 나의 입시 전략)는 항상 템플릿 컬럼 순서를 쓴다.
 *
 * 의존성 없음: 시트를 2차원 배열(unknown[][])로 받아 처리한다.
 *   - SheetJS:  XLSX.utils.sheet_to_json(ws, { header: 1, raw: true })
 *   - ExcelJS:  ws.getSheetValues() 가공
 */

/* ────────────────────────────── 타입 ────────────────────────────── */

/** 템플릿 헤더 그대로 — DB 컬럼 및 화면 표시 순서 */
export const TEMPLATE_COLUMNS = [
  "학년학기",
  "교과",
  "이수구분",
  "과목명",
  "학점",
  "원점수",
  "과목평균",
  "성취도",
  "A비율",
  "B비율",
  "C비율",
  "D비율",
  "E비율",
  "석차등급",
  "수강자수",
] as const;

export type TemplateColumn = (typeof TEMPLATE_COLUMNS)[number];

/** 성취도별 분포비율 (A~E) */
export type Distribution = Partial<Record<"A" | "B" | "C" | "D" | "E", number>>;

/** 정규화 결과 — 두 양식이 모두 이 형태로 수렴한다 */
export type NormalizedRecord = {
  /** 학생 식별: 학생 업로드=세션 user.id, 관리자 업로드=학년-반-번호 */
  studentKey: string;
  /** 관리자 업로드에서만 채워짐 */
  studentName: string | null;
  gradeNo: number | null;
  classNo: number | null;
  studentNo: number | null;

  /** 이수 학년/학기 (정수) */
  gradeLevel: number;
  semester: number;
  /** 템플릿 표기 그대로: "1학년 1학기" */
  gradeTerm: string;

  subjectGroup: string;
  courseType: string;
  subjectName: string;
  credits: number | null;

  rawScore: number | null;
  average: number | null;
  /** NEIS 양식에만 존재 */
  stdDev: number | null;
  achievement: string;
  rankGrade: number | null;
  studentCount: number | null;
  distribution: Distribution;
};

export type ParseResult = {
  records: NormalizedRecord[];
  /** 데이터로 인식하지 못한 행 번호(1-based) */
  skippedRows: number[];
  /** 파일에서 감지한 양식 */
  format: "template" | "admin";
  /** 누락되었거나 비어 있는 필수값 경고 */
  warnings: string[];
  /** 헤더 행을 찾았는지 여부 */
  headerFound: boolean;
};

/* ─────────────────────────── 문자열 파싱 ─────────────────────────── */

const TEXT = (v: unknown): string =>
  v === null || v === undefined ? "" : String(v).trim();

const NUM = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
};

/** "1학년 1학기" / "1-1" / "1학년1학기" → { gradeLevel:1, semester:1 } */
export function parseGradeTerm(value: unknown): {
  gradeLevel: number | null;
  semester: number | null;
  label: string;
} {
  const raw = TEXT(value);
  if (!raw) return { gradeLevel: null, semester: null, label: "" };

  // N수/기타 계열
  if (/n수|기타/i.test(raw)) {
    return { gradeLevel: 4, semester: 1, label: raw };
  }

  const gradeHit = raw.match(/(\d)\s*학년/);
  const semHit = raw.match(/(\d)\s*학기/);
  if (gradeHit || semHit) {
    const g = gradeHit ? Number(gradeHit[1]) : null;
    const s = semHit ? Number(semHit[1]) : null;
    return {
      gradeLevel: g,
      semester: s,
      label: g && s ? `${g}학년 ${s}학기` : raw,
    };
  }

  // "1-1" / "1/1"
  const pair = raw.match(/(\d)\s*[-\/]\s*(\d)/);
  if (pair) {
    const g = Number(pair[1]);
    const s = Number(pair[2]);
    return { gradeLevel: g, semester: s, label: `${g}학년 ${s}학기` };
  }

  return { gradeLevel: null, semester: null, label: raw };
}

/** "88/72.4(14.2)" → { raw:88, avg:72.4, stdDev:14.2 } */
export function parseScoreCell(value: unknown): {
  rawScore: number | null;
  average: number | null;
  stdDev: number | null;
} {
  const raw = TEXT(value);
  if (!raw) return { rawScore: null, average: null, stdDev: null };

  // 88/72.4(14.2)  또는  88/72.4
  const m = raw.match(
    /^\s*(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)\s*(?:\(\s*(-?\d+(?:\.\d+)?)\s*\))?\s*$/,
  );
  if (m) {
    return {
      rawScore: Number(m[1]),
      average: Number(m[2]),
      stdDev: m[3] ? Number(m[3]) : null,
    };
  }

  const single = NUM(raw);
  return { rawScore: single, average: null, stdDev: null };
}

/** "B(245)" → { achievement:"B", studentCount:245 } */
export function parseAchievementCell(value: unknown): {
  achievement: string;
  studentCount: number | null;
} {
  const raw = TEXT(value);
  if (!raw) return { achievement: "", studentCount: null };

  const m = raw.match(/^\s*([A-E]|P)\s*(?:\(\s*(\d+)\s*\))?\s*$/i);
  if (m) {
    return {
      achievement: m[1].toUpperCase(),
      studentCount: m[2] ? Number(m[2]) : null,
    };
  }

  // "B (245명)"
  const loose = raw.match(/^\s*([A-E]|P)\b/i);
  return {
    achievement: loose ? loose[1].toUpperCase() : raw,
    studentCount: NUM(raw.replace(/[^0-9]/g, "")) ?? null,
  };
}

/** "A(42.4) B(38.1) C(19.5)" → { A:42.4, B:38.1, C:19.5 } */
export function parseDistributionText(value: unknown): Distribution {
  const raw = TEXT(value);
  if (!raw) return {};

  const out: Distribution = {};
  const re = /([A-E])\s*\(?\s*(\d+(?:\.\d+)?)\s*%?\s*\)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    out[m[1] as keyof Distribution] = Number(m[2]);
  }
  return out;
}

/* ────────────────────────── 헤더 자동 탐지 ────────────────────────── */

const norm = (v: unknown) =>
  TEXT(v).replace(/\s|\(|\)|\/|·|ㆍ/g, "").toUpperCase();

/** 헤더 행 번호(0-based)와 양식 판별 */
export function detectHeader(rows: unknown[][]): {
  headerIndex: number;
  format: "template" | "admin";
  map: Record<string, number>;
} | null {
  const limit = Math.min(rows.length, 15);

  for (let i = 0; i < limit; i++) {
    const cells = (rows[i] ?? []).map(norm);
    if (!cells.some(Boolean)) continue;

    const has = (...names: string[]) => names.some((n) => cells.includes(n));
    const idx = (...names: string[]) => {
      for (const n of names) {
        const j = cells.indexOf(n);
        if (j !== -1) return j;
      }
      return -1;
    };

    // 학생 템플릿: 학년학기 + 과목명
    if (has("학년학기") && has("과목명")) {
      return {
        headerIndex: i,
        format: "template",
        map: {
          gradeTerm: idx("학년학기"),
          subjectGroup: idx("교과"),
          courseType: idx("이수구분"),
          subjectName: idx("과목명", "과목"),
          credits: idx("학점", "단위수"),
          rawScore: idx("원점수"),
          average: idx("과목평균"),
          achievement: idx("성취도"),
          aRatio: idx("A비율"),
          bRatio: idx("B비율"),
          cRatio: idx("C비율"),
          dRatio: idx("D비율"),
          eRatio: idx("E비율"),
          rankGrade: idx("석차등급"),
          studentCount: idx("수강자수"),
        },
      };
    }

    // 관리자 / NEIS: 이수학년 + 이수학기 (또는 과목)
    if (has("이수학년") && (has("과목") || has("과목명"))) {
      return {
        headerIndex: i,
        format: "admin",
        map: {
          gradeNo: idx("학년"),
          classNo: idx("반"),
          studentNo: idx("번호"),
          studentName: idx("성명", "이름"),
          gradeLevel: idx("이수학년"),
          semester: idx("이수학기"),
          subjectGroup: idx("교과"),
          subjectName: idx("과목", "과목명"),
          credits: idx("단위수학점", "단위수", "학점"),
          scoreCell: idx("원점수과목평균표준편차", "원점수"),
          average: idx("과목평균"),
          stdDev: idx("표준편차"),
          achievementCell: idx("성취도수강자수", "성취도"),
          rankGrade: idx("석차등급"),
          studentCount: idx("수강자수"),
          distributionText: idx("성취도별분포비율", "성취도분포비율"),
        },
      };
    }
  }

  return null;
}

/* ───────────────────────────── 정규화 ───────────────────────────── */

const cell = (row: unknown[], i: number): unknown =>
  i >= 0 && i < row.length ? row[i] : undefined;

/**
 * 시트 2차원 배열 → 정규화 레코드
 * @param rows     시트 전체 (헤더 포함)
 * @param fallbackStudentKey  학생 본인 업로드일 때 세션 user.id
 */
export function normalizeSheet(
  rows: unknown[][],
  fallbackStudentKey = "",
): ParseResult {
  const warnings: string[] = [];
  const skippedRows: number[] = [];

  const header = detectHeader(rows);
  if (!header) {
    return {
      records: [],
      skippedRows: [],
      format: "template",
      warnings: ["헤더 행을 찾지 못했습니다. (학년학기 또는 이수학년 컬럼 필요)"],
      headerFound: false,
    };
  }

  const { headerIndex, format, map } = header;
  const records: NormalizedRecord[] = [];

  // 세로 병합 대응: 학생 정보는 위 값으로 채운다(forward-fill).
  let carryGradeNo: number | null = null;
  let carryClassNo: number | null = null;
  let carryStudentNo: number | null = null;
  let carryName: string | null = null;

  for (let r = headerIndex + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    if (!row.some((v) => TEXT(v) !== "")) continue; // 빈 행

    const subjectName = TEXT(cell(row, map.subjectName));
    if (!subjectName) {
      skippedRows.push(r + 1);
      continue;
    }

    let gradeNo: number | null = null;
    let classNo: number | null = null;
    let studentNo: number | null = null;
    let studentName: string | null = null;

    let gradeLevel: number | null = null;
    let semester: number | null = null;
    let gradeTerm = "";

    if (format === "admin") {
      gradeNo = NUM(cell(row, map.gradeNo)) ?? carryGradeNo;
      classNo = NUM(cell(row, map.classNo)) ?? carryClassNo;
      studentNo = NUM(cell(row, map.studentNo)) ?? carryStudentNo;
      studentName = TEXT(cell(row, map.studentName)) || carryName;

      carryGradeNo = gradeNo;
      carryClassNo = classNo;
      carryStudentNo = studentNo;
      carryName = studentName;

      gradeLevel = NUM(cell(row, map.gradeLevel));
      semester = NUM(cell(row, map.semester));
      gradeTerm =
        gradeLevel && semester ? `${gradeLevel}학년 ${semester}학기` : "";
    } else {
      const parsed = parseGradeTerm(cell(row, map.gradeTerm));
      gradeLevel = parsed.gradeLevel;
      semester = parsed.semester;
      gradeTerm = parsed.label;
    }

    if (!gradeLevel || !semester) {
      warnings.push(`${r + 1}행: 학년/학기 값을 해석하지 못했습니다.`);
    }

    // 점수 · 성취도 · 분포
    let rawScore: number | null = null;
    let average: number | null = null;
    let stdDev: number | null = null;
    let achievement = "";
    let studentCount: number | null = null;
    let distribution: Distribution = {};

    if (format === "admin") {
      const score = parseScoreCell(cell(row, map.scoreCell));
      rawScore = score.rawScore ?? NUM(cell(row, map.rawScore));
      average = score.average ?? NUM(cell(row, map.average));
      stdDev = score.stdDev ?? NUM(cell(row, map.stdDev));

      const ach = parseAchievementCell(cell(row, map.achievementCell));
      achievement = ach.achievement;
      studentCount = ach.studentCount ?? NUM(cell(row, map.studentCount));

      distribution = parseDistributionText(cell(row, map.distributionText));
    } else {
      rawScore = NUM(cell(row, map.rawScore));
      average = NUM(cell(row, map.average));
      const ach = parseAchievementCell(cell(row, map.achievement));
      achievement = ach.achievement;
      studentCount = NUM(cell(row, map.studentCount)) ?? ach.studentCount;

      for (const key of ["A", "B", "C", "D", "E"] as const) {
        const v = NUM(cell(row, map[`${key.toLowerCase()}Ratio` as keyof typeof map]));
        if (v !== null) distribution[key] = v;
      }
    }

    const studentKey =
      format === "admin"
        ? [gradeNo ?? "", classNo ?? "", studentNo ?? ""].join("-")
        : fallbackStudentKey;

    if (format === "admin" && studentKey === "--") {
      warnings.push(`${r + 1}행: 학년/반/번호를 찾지 못했습니다.`);
    }

    records.push({
      studentKey,
      studentName: format === "admin" ? studentName : null,
      gradeNo,
      classNo,
      studentNo,
      gradeLevel: gradeLevel ?? 0,
      semester: semester ?? 0,
      gradeTerm,
      subjectGroup: TEXT(cell(row, map.subjectGroup)),
      courseType:
        format === "admin" ? "" : TEXT(cell(row, map.courseType)),
      subjectName,
      credits: NUM(cell(row, map.credits)),
      rawScore,
      average,
      stdDev,
      achievement,
      rankGrade: NUM(cell(row, map.rankGrade)),
      studentCount,
      distribution,
    });
  }

  return { records, skippedRows, format, warnings, headerFound: true };
}

/**
 * 워크북 전체에서 첫 번째 시트만 읽는다.
 * (템플릿의 '콤보박스' 시트처럼 검증용 시트가 성적으로 저장되는 것을 막는다)
 */
export function normalizeWorkbook(
  sheets: { name: string; rows: unknown[][] }[],
  fallbackStudentKey = "",
): ParseResult & { sheetName: string } {
  if (!sheets.length) {
    return {
      records: [],
      skippedRows: [],
      format: "template",
      warnings: ["시트가 없습니다."],
      headerFound: false,
      sheetName: "",
    };
  }

  // 헤더가 잡히는 "첫 번째" 시트만 사용한다.
  // (레코드 수로 판단하면 데이터가 비어 있을 때 '콤보박스' 같은 보조 시트로 넘어가
  //  195행의 과목 목록이 성적으로 저장되는 사고가 난다)
  for (const sheet of sheets) {
    const result = normalizeSheet(sheet.rows, fallbackStudentKey);
    if (result.headerFound) {
      return { ...result, sheetName: sheet.name };
    }
  }

  const first = sheets[0];
  return {
    ...normalizeSheet(first.rows, fallbackStudentKey),
    sheetName: first.name,
  };
}

/* ─────────────────────── 템플릿 형태로 되돌리기 ─────────────────────── */

/** DB → 템플릿 컬럼 순서의 표시용 행 */
export function toTemplateRow(record: NormalizedRecord): Record<TemplateColumn, string | number> {
  return {
    학년학기: record.gradeTerm,
    교과: record.subjectGroup,
    이수구분: record.courseType,
    과목명: record.subjectName,
    학점: record.credits ?? "",
    원점수: record.rawScore ?? "",
    과목평균: record.average ?? "",
    성취도: record.achievement,
    A비율: record.distribution.A ?? "",
    B비율: record.distribution.B ?? "",
    C비율: record.distribution.C ?? "",
    D비율: record.distribution.D ?? "",
    E비율: record.distribution.E ?? "",
    석차등급: record.rankGrade ?? "",
    수강자수: record.studentCount ?? "",
  };
}

/** 화면 표시용 (내신 성적 직접 입력 / 나의 입시 전략 공통) */
export function toTemplateRows(records: NormalizedRecord[]) {
  return records.map(toTemplateRow);
}
