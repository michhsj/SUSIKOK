//src\app\api\admin\university-conversion\score-tables\import\route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateUniversityConversionSummaryFromTestSet } from "@/lib/university-conversion/calculate-rule-summary";
import * as XLSX from "xlsx";

type ScoreTableTargetValues = {
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
};

type ScoreTableUploadMetadataPayload = {
  table: {
    code: string;
    name: string;
    description?: string;
    sourceType?: "excel";
  };
  binding: {
    ruleId?: string;
    applyMode?: "NONE" | "INTEGRATED_AVERAGE_TO_BASE_SCORE";
    sourceMetric?: "INTEGRATED_AVERAGE_SCORE";
    baseColumn?:
      | "SCORE_1000"
      | "SCORE_700"
      | "SCORE_400"
      | "SCORE_200"
      | "SCORE_150";
  };
  targetValues?: Partial<ScoreTableTargetValues>;
  excelParseOptions?: {
    sheetName?: string;
    headerRowIndex?: number;
    dataStartRowIndex?: number;
  };
};

type ScoreTableRowInput = {
  minScore: number;
  maxScore: number;
  finalGrade: number;
  score1000: number;
  score700: number;
  score400: number;
  score200: number;
  score150: number;
  sortOrder: number;
};

type ScoreTableDelegate = {
  upsert(args: unknown): Promise<{ id: string }>;
};

type ScoreTableRowDelegate = {
  deleteMany(args: unknown): Promise<unknown>;
  createMany(args: unknown): Promise<unknown>;
};

type ScoreTableBindingDelegate = {
  upsert(args: unknown): Promise<{ id: string }>;
};

function getPrismaDelegate<T>(tx: unknown, key: string): T {
  const delegate = (tx as Record<string, unknown>)[key];

  if (!delegate) {
    throw new Error(
      `Prisma Client에 '${key}' 모델이 없습니다. Prisma 스키마 적용 후 prisma generate를 먼저 실행해 주세요.`
    );
  }

  return delegate as T;
}

type UniversityConversionCalculationInput = Parameters<
  typeof calculateUniversityConversionSummaryFromTestSet
>[0];

type UniversityConversionCalculationPayload =
  UniversityConversionCalculationInput["payload"];

type UniversityConversionCalculatedSummary = ReturnType<
  typeof calculateUniversityConversionSummaryFromTestSet
>;

type ExtendedUniversityConversionCalculationPayload =
  UniversityConversionCalculationPayload & {
    testScoreLink?: {
      testSetId?: string | null;
      testSetName?: string;
      rowCount?: number;
      attendanceIncluded?: boolean;
    };
    calculatedSummary?: {
      commonScore?: string;
      careerContributionScore?: string;
      attendanceScore?: string;
      finalScore?: string;
    };
  };

type RecalculationLinkedTestSetRecord = {
  userId: string;
  scoreRows: UniversityConversionCalculationInput["scoreRows"];
} | null;

type StoredStudentAttendanceRecord =
  | {
      includeAttendance: boolean | null;
      absence: number | null;
      lateness: number | null;
      earlyLeave: number | null;
      outing: number | null;
    }
  | null;

type StudentRecordAttendanceReader = {
  studentRecordAttendance: {
    findUnique(args: unknown): Promise<StoredStudentAttendanceRecord>;
  };
};

type JsonErrorResponse = {
  success: false;
  message: string;
  fieldErrors?: Record<string, string>;
};

type JsonSuccessResponse = {
  success: true;
  message: string;
  data: {
    ruleId: string;
    scoreTableId: string;
    bindingId: string;
    importedRowCount: number;
    targetValues: ScoreTableTargetValues;
  };
};

const REQUIRED_HEADERS = [
  "minScore",
  "maxScore",
  "finalGrade",
  "score1000",
  "score700",
  "score400",
  "score200",
  "score150",
  "sortOrder",
] as const;

const DEFAULT_SHEET_NAME = "score_table";
const DEFAULT_HEADER_ROW_INDEX = 1;
const DEFAULT_DATA_START_ROW_INDEX = 2;

function jsonError(
  message: string,
  status = 400,
  fieldErrors?: Record<string, string>
) {
  const body: JsonErrorResponse = {
    success: false,
    message,
    ...(fieldErrors ? { fieldErrors } : {}),
  };

  return NextResponse.json(body, { status });
}

function jsonSuccess(data: JsonSuccessResponse["data"]) {
  const body: JsonSuccessResponse = {
    success: true,
    message: "점수표 업로드 및 규칙 연결이 완료되었습니다.",
    data,
  };

  return NextResponse.json(body, { status: 200 });
}

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeCompareText(value: unknown) {
  return toText(value).replace(/\s+/g, " ");
}

function toPositiveInteger(value: unknown, fallback: number) {
  const text = toText(value);
  if (!text) return fallback;
  const parsed = Number.parseInt(text, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function toOptionalNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    const normalized = value.replace(/,/g, "").trim();
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mapStoredAttendanceToCalculationInput(
  attendance: StoredStudentAttendanceRecord
): UniversityConversionCalculationInput["attendance"] {
  if (!attendance || attendance.includeAttendance !== true) {
    return null;
  }

  return {
    absenceDays: attendance.absence != null ? String(attendance.absence) : "",
    lateness: attendance.lateness != null ? String(attendance.lateness) : "",
    earlyLeave:
      attendance.earlyLeave != null ? String(attendance.earlyLeave) : "",
    outing: attendance.outing != null ? String(attendance.outing) : "",
  };
}

function hasAttendanceCalculationValues(
  attendance: UniversityConversionCalculationInput["attendance"]
): boolean {
  if (!attendance || typeof attendance !== "object") {
    return false;
  }

  const record = attendance as Record<string, unknown>;

  return ["absenceDays", "lateness", "earlyLeave", "outing"].some((key) => {
    const value = record[key];
    return typeof value === "string" ? value.trim().length > 0 : value != null;
  });
}

async function resolveStoredAttendanceForCalculation(
  db: StudentRecordAttendanceReader,
  userId: string
): Promise<UniversityConversionCalculationInput["attendance"]> {
  const storedAttendance = await db.studentRecordAttendance.findUnique({
    where: { userId },
    select: {
      includeAttendance: true,
      absence: true,
      lateness: true,
      earlyLeave: true,
      outing: true,
    },
  });

  const mappedAttendance = mapStoredAttendanceToCalculationInput(
    storedAttendance
  );

  return hasAttendanceCalculationValues(mappedAttendance)
    ? mappedAttendance
    : null;
}

function buildScoreTableBindingPayload(
  binding: ScoreTableUploadMetadataPayload["binding"]
) {
  return {
    applyMode: binding.applyMode || "INTEGRATED_AVERAGE_TO_BASE_SCORE",
    sourceMetric: binding.sourceMetric || "INTEGRATED_AVERAGE_SCORE",
    baseColumn: binding.baseColumn || "SCORE_1000",
  };
}

function buildScoreTableRowsPayload(rows: ScoreTableRowInput[]) {
  return rows.map((row) => ({
    minScore: row.minScore,
    maxScore: row.maxScore,
    finalGrade: row.finalGrade,
    score1000: row.score1000,
    score700: row.score700,
    score400: row.score400,
    score200: row.score200,
    score150: row.score150,
    sortOrder: row.sortOrder,
  }));
}

function buildRawPayloadWithUploadedScoreTable(
  rawPayload: unknown,
  binding: ScoreTableUploadMetadataPayload["binding"],
  rows: ScoreTableRowInput[]
): ExtendedUniversityConversionCalculationPayload | null {
  if (!isRecord(rawPayload)) {
    return null;
  }

  return {
    ...(rawPayload as ExtendedUniversityConversionCalculationPayload),
    scoreTableBinding: buildScoreTableBindingPayload(binding),
    scoreTableRows: buildScoreTableRowsPayload(rows),
  };
}

function buildCalculatedSummaryStrings(
  summary: UniversityConversionCalculatedSummary
) {
  return {
    commonScore: String(summary.commonScore ?? 0),
    careerContributionScore: String(summary.careerContributionScore ?? 0),
    attendanceScore: String(summary.attendanceScore ?? 0),
    finalScore: String(summary.finalScore ?? 0),
  };
}

function buildRawPayloadWithCalculatedSummary(
  payload: ExtendedUniversityConversionCalculationPayload,
  summary: UniversityConversionCalculatedSummary,
  linkedTestSet: Exclude<RecalculationLinkedTestSetRecord, null>,
  calculatedAttendance: UniversityConversionCalculationInput["attendance"]
): ExtendedUniversityConversionCalculationPayload {
  const currentTestScoreLink = isRecord(payload.testScoreLink)
    ? payload.testScoreLink
    : {};

  return {
    ...payload,
    testScoreLink: {
      ...currentTestScoreLink,
      rowCount: linkedTestSet.scoreRows.length,
      attendanceIncluded: hasAttendanceCalculationValues(calculatedAttendance),
    },
    calculatedSummary: buildCalculatedSummaryStrings(summary),
  };
}

function readMetadataSheet(
  workbook: XLSX.WorkBook
): Partial<ScoreTableUploadMetadataPayload> {
  const metadataSheetName = workbook.SheetNames.find(
    (name) => normalizeCompareText(name).toLowerCase() === "metadata"
  );

  if (!metadataSheetName) {
    return {};
  }

  const sheet = workbook.Sheets[metadataSheetName];
  const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    raw: false,
    defval: "",
  });

  const map = new Map<string, string>();

  rows.slice(1).forEach((row) => {
    const key = toText(row[0]);
    const value = toText(row[1]);
    if (key) {
      map.set(key, value);
    }
  });

  return {
    table: {
      code: map.get("code") || "",
      name: map.get("name") || "",
      description: map.get("description") || "",
      sourceType: "excel",
    },
    binding: {
      applyMode:
        (map.get("applyMode") as
          | "NONE"
          | "INTEGRATED_AVERAGE_TO_BASE_SCORE"
          | undefined) ?? "INTEGRATED_AVERAGE_TO_BASE_SCORE",
      sourceMetric:
        (map.get("sourceMetric") as
          | "INTEGRATED_AVERAGE_SCORE"
          | undefined) ?? "INTEGRATED_AVERAGE_SCORE",
      baseColumn:
        (map.get("baseColumn") as
          | "SCORE_1000"
          | "SCORE_700"
          | "SCORE_400"
          | "SCORE_200"
          | "SCORE_150"
          | undefined) ?? "SCORE_1000",
    },
    excelParseOptions: {
      sheetName: map.get("sheetName") || DEFAULT_SHEET_NAME,
      headerRowIndex: toPositiveInteger(
        map.get("headerRowIndex"),
        DEFAULT_HEADER_ROW_INDEX
      ),
      dataStartRowIndex: toPositiveInteger(
        map.get("dataStartRowIndex"),
        DEFAULT_DATA_START_ROW_INDEX
      ),
    },
  };
}

function mergeMetadata(
  explicitMetadata: Partial<ScoreTableUploadMetadataPayload>,
  sheetMetadata: Partial<ScoreTableUploadMetadataPayload>
): ScoreTableUploadMetadataPayload {
  return {
    table: {
      code:
        toText(explicitMetadata.table?.code) ||
        toText(sheetMetadata.table?.code),
      name:
        toText(explicitMetadata.table?.name) ||
        toText(sheetMetadata.table?.name),
      description:
        toText(explicitMetadata.table?.description) ||
        toText(sheetMetadata.table?.description),
      sourceType: "excel",
    },
    binding: {
      ruleId:
        toText(explicitMetadata.binding?.ruleId) ||
        toText(sheetMetadata.binding?.ruleId),
      applyMode:
        explicitMetadata.binding?.applyMode ||
        sheetMetadata.binding?.applyMode ||
        "INTEGRATED_AVERAGE_TO_BASE_SCORE",
      sourceMetric:
        explicitMetadata.binding?.sourceMetric ||
        sheetMetadata.binding?.sourceMetric ||
        "INTEGRATED_AVERAGE_SCORE",
      baseColumn:
        explicitMetadata.binding?.baseColumn ||
        sheetMetadata.binding?.baseColumn ||
        "SCORE_1000",
    },
    targetValues: {
      region:
        toText(explicitMetadata.targetValues?.region) ||
        toText(sheetMetadata.targetValues?.region),
      university:
        toText(explicitMetadata.targetValues?.university) ||
        toText(sheetMetadata.targetValues?.university),
      admissionType:
        toText(explicitMetadata.targetValues?.admissionType) ||
        toText(sheetMetadata.targetValues?.admissionType),
      admissionName:
        toText(explicitMetadata.targetValues?.admissionName) ||
        toText(sheetMetadata.targetValues?.admissionName),
      track:
        toText(explicitMetadata.targetValues?.track) ||
        toText(sheetMetadata.targetValues?.track),
      collegeName:
        toText(explicitMetadata.targetValues?.collegeName) ||
        toText(sheetMetadata.targetValues?.collegeName),
      recruitmentUnit:
        toText(explicitMetadata.targetValues?.recruitmentUnit) ||
        toText(sheetMetadata.targetValues?.recruitmentUnit),
    },
    excelParseOptions: {
      sheetName:
        toText(explicitMetadata.excelParseOptions?.sheetName) ||
        toText(sheetMetadata.excelParseOptions?.sheetName) ||
        DEFAULT_SHEET_NAME,
      headerRowIndex:
        explicitMetadata.excelParseOptions?.headerRowIndex ||
        sheetMetadata.excelParseOptions?.headerRowIndex ||
        DEFAULT_HEADER_ROW_INDEX,
      dataStartRowIndex:
        explicitMetadata.excelParseOptions?.dataStartRowIndex ||
        sheetMetadata.excelParseOptions?.dataStartRowIndex ||
        DEFAULT_DATA_START_ROW_INDEX,
    },
  };
}

function validateMetadata(metadata: ScoreTableUploadMetadataPayload) {
  const fieldErrors: Record<string, string> = {};

  if (!toText(metadata.table.code)) {
    fieldErrors["table.code"] = "점수표 코드가 필요합니다.";
  }

  if (!toText(metadata.table.name)) {
    fieldErrors["table.name"] = "점수표 이름이 필요합니다.";
  }

  const hasRuleId = Boolean(toText(metadata.binding.ruleId));
  const hasTargetValues = Object.values(metadata.targetValues ?? {}).some(
    (value) => Boolean(toText(value))
  );

  if (!hasRuleId && !hasTargetValues) {
    fieldErrors.binding =
      "binding.ruleId 또는 targetValues 중 하나는 반드시 필요합니다.";
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

function extractRowsFromSheet(options: {
  workbook: XLSX.WorkBook;
  sheetName: string;
  headerRowIndex: number;
  dataStartRowIndex: number;
}) {
  const sheet = options.workbook.Sheets[options.sheetName];

  if (!sheet) {
    throw new Error(`엑셀 시트 '${options.sheetName}'를 찾을 수 없습니다.`);
  }

  const matrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    raw: false,
    defval: "",
  });

  const headerRow = matrix[options.headerRowIndex - 1] ?? [];
  const headers = headerRow.map((value) => toText(value));

  REQUIRED_HEADERS.forEach((header) => {
    if (!headers.includes(header)) {
      throw new Error(`필수 컬럼 '${header}'가 없습니다.`);
    }
  });

  const headerIndexMap = Object.fromEntries(
    headers.map((header, index) => [header, index])
  ) as Record<(typeof REQUIRED_HEADERS)[number], number>;

  const fieldErrors: Record<string, string> = {};
  const rows: ScoreTableRowInput[] = [];

  for (
    let rowIndex = options.dataStartRowIndex - 1;
    rowIndex < matrix.length;
    rowIndex += 1
  ) {
    const row = matrix[rowIndex] ?? [];
    const sortOrder = toOptionalNumber(row[headerIndexMap.sortOrder]);
    const minScore = toOptionalNumber(row[headerIndexMap.minScore]);
    const maxScore = toOptionalNumber(row[headerIndexMap.maxScore]);
    const finalGrade = toOptionalNumber(row[headerIndexMap.finalGrade]);
    const score1000 = toOptionalNumber(row[headerIndexMap.score1000]);
    const score700 = toOptionalNumber(row[headerIndexMap.score700]);
    const score400 = toOptionalNumber(row[headerIndexMap.score400]);
    const score200 = toOptionalNumber(row[headerIndexMap.score200]);
    const score150 = toOptionalNumber(row[headerIndexMap.score150]);

    const isCompletelyEmpty = [
      sortOrder,
      minScore,
      maxScore,
      finalGrade,
      score1000,
      score700,
      score400,
      score200,
      score150,
    ].every((value) => value == null);

    if (isCompletelyEmpty) {
      continue;
    }

    const rowLabel = `${rowIndex + 1}행`;

    if (minScore == null)
      fieldErrors[`rows.${rowIndex}.minScore`] =
        `${rowLabel} minScore 값이 필요합니다.`;
    if (maxScore == null)
      fieldErrors[`rows.${rowIndex}.maxScore`] =
        `${rowLabel} maxScore 값이 필요합니다.`;
    if (finalGrade == null)
      fieldErrors[`rows.${rowIndex}.finalGrade`] =
        `${rowLabel} finalGrade 값이 필요합니다.`;
    if (score1000 == null)
      fieldErrors[`rows.${rowIndex}.score1000`] =
        `${rowLabel} score1000 값이 필요합니다.`;
    if (score700 == null)
      fieldErrors[`rows.${rowIndex}.score700`] =
        `${rowLabel} score700 값이 필요합니다.`;
    if (score400 == null)
      fieldErrors[`rows.${rowIndex}.score400`] =
        `${rowLabel} score400 값이 필요합니다.`;
    if (score200 == null)
      fieldErrors[`rows.${rowIndex}.score200`] =
        `${rowLabel} score200 값이 필요합니다.`;
    if (score150 == null)
      fieldErrors[`rows.${rowIndex}.score150`] =
        `${rowLabel} score150 값이 필요합니다.`;
    if (sortOrder == null)
      fieldErrors[`rows.${rowIndex}.sortOrder`] =
        `${rowLabel} sortOrder 값이 필요합니다.`;

    if (
      Object.keys(fieldErrors).some((key) =>
        key.startsWith(`rows.${rowIndex}.`)
      )
    ) {
      continue;
    }

    if (minScore! > maxScore!) {
      fieldErrors[`rows.${rowIndex}.range`] =
        `${rowLabel} minScore는 maxScore보다 클 수 없습니다.`;
      continue;
    }

    rows.push({
      minScore: minScore!,
      maxScore: maxScore!,
      finalGrade: finalGrade!,
      score1000: score1000!,
      score700: score700!,
      score400: score400!,
      score200: score200!,
      score150: score150!,
      sortOrder: Math.trunc(sortOrder!),
    });
  }

  const hasDuplicateSortOrder =
    new Set(rows.map((row) => row.sortOrder)).size !== rows.length;
  if (hasDuplicateSortOrder) {
    fieldErrors.sortOrder = "sortOrder 값은 중복될 수 없습니다.";
  }

  return {
    valid: Object.keys(fieldErrors).length === 0 && rows.length > 0,
    fieldErrors:
      rows.length === 0
        ? { rows: "업로드할 점수표 데이터 행이 없습니다." }
        : fieldErrors,
    rows: rows.sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

async function resolveRuleId(metadata: ScoreTableUploadMetadataPayload) {
  const explicitRuleId = toText(metadata.binding.ruleId);
  if (explicitRuleId) {
    const rule = await prisma.universityConversionRule.findUnique({
      where: { id: explicitRuleId },
      select: {
        id: true,
        region: true,
        university: true,
        admissionType: true,
        admissionName: true,
        track: true,
        collegeName: true,
        recruitmentUnit: true,
      },
    });

    if (!rule) {
      throw new Error("지정한 ruleId의 환산 규칙을 찾을 수 없습니다.");
    }

    return {
      ruleId: rule.id,
      targetValues: {
        region: rule.region ?? "",
        university: rule.university ?? "",
        admissionType: rule.admissionType ?? "",
        admissionName: rule.admissionName ?? "",
        track: rule.track ?? "",
        collegeName: rule.collegeName ?? "",
        recruitmentUnit: rule.recruitmentUnit ?? "",
      } satisfies ScoreTableTargetValues,
    };
  }

  const targetValues = metadata.targetValues ?? {};
  const normalizedTargetValues = {
    region: toText(targetValues.region),
    university: toText(targetValues.university),
    admissionType: toText(targetValues.admissionType),
    admissionName: toText(targetValues.admissionName),
    track: toText(targetValues.track),
    collegeName: toText(targetValues.collegeName),
    recruitmentUnit: toText(targetValues.recruitmentUnit),
  } satisfies ScoreTableTargetValues;

  const whereClause: Record<string, unknown> = {
    region: normalizedTargetValues.region,
    university: normalizedTargetValues.university,
    admissionType: normalizedTargetValues.admissionType,
  };

  const optionalConditions = [
    ["admissionName", normalizedTargetValues.admissionName],
    ["track", normalizedTargetValues.track],
    ["collegeName", normalizedTargetValues.collegeName],
    ["recruitmentUnit", normalizedTargetValues.recruitmentUnit],
  ]
    .filter(([, value]) => Boolean(value))
    .map(([key, value]) => ({ [key]: value }));

  if (optionalConditions.length > 0) {
    whereClause.AND = optionalConditions;
  }

  const rule = await prisma.universityConversionRule.findFirst({
    where: whereClause,
    orderBy: {
      updatedAt: "desc",
    },
    select: {
      id: true,
      region: true,
      university: true,
      admissionType: true,
      admissionName: true,
      track: true,
      collegeName: true,
      recruitmentUnit: true,
    },
  });

  if (!rule) {
    throw new Error(
      "targetValues와 일치하는 환산 규칙을 찾을 수 없습니다. 먼저 현재 환산 규칙을 저장한 뒤 다시 업로드해 주세요."
    );
  }

  return {
    ruleId: rule.id,
    targetValues: {
      region: rule.region ?? "",
      university: rule.university ?? "",
      admissionType: rule.admissionType ?? "",
      admissionName: rule.admissionName ?? "",
      track: rule.track ?? "",
      collegeName: rule.collegeName ?? "",
      recruitmentUnit: rule.recruitmentUnit ?? "",
    } satisfies ScoreTableTargetValues,
  };
}

export async function POST(request: NextRequest) {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return jsonError("multipart/form-data 본문을 읽을 수 없습니다.", 400);
  }

  const fileEntry = formData.get("file");
  const metadataEntry = formData.get("metadata");

  if (!(fileEntry instanceof File)) {
    return jsonError("엑셀 파일(file)이 필요합니다.", 400, {
      file: "업로드할 엑셀 파일을 선택해 주세요.",
    });
  }

  const fileName = toText(fileEntry.name).toLowerCase();
  if (!fileName.endsWith(".xlsx") && !fileName.endsWith(".xls")) {
    return jsonError("엑셀 파일만 업로드할 수 있습니다.", 400, {
      file: ".xlsx 또는 .xls 파일만 허용됩니다.",
    });
  }

  let workbook: XLSX.WorkBook;

  try {
    const arrayBuffer = await fileEntry.arrayBuffer();
    workbook = XLSX.read(arrayBuffer, { type: "array" });
  } catch {
    return jsonError("엑셀 파일을 읽을 수 없습니다.", 400, {
      file: "손상되지 않은 엑셀 파일인지 확인해 주세요.",
    });
  }

  let explicitMetadata: Partial<ScoreTableUploadMetadataPayload> = {};

  if (typeof metadataEntry === "string" && toText(metadataEntry)) {
    try {
      const parsed = JSON.parse(metadataEntry);
      if (!isRecord(parsed)) {
        return jsonError("metadata JSON 형식이 올바르지 않습니다.", 400, {
          metadata: "metadata는 JSON 객체여야 합니다.",
        });
      }
      explicitMetadata = parsed as Partial<ScoreTableUploadMetadataPayload>;
    } catch {
      return jsonError("metadata JSON 파싱에 실패했습니다.", 400, {
        metadata: "metadata JSON 문자열 형식을 확인해 주세요.",
      });
    }
  }

  const sheetMetadata = readMetadataSheet(workbook);
  const metadata = mergeMetadata(explicitMetadata, sheetMetadata);
  const metadataValidation = validateMetadata(metadata);

  if (!metadataValidation.valid) {
    return jsonError(
      "업로드 메타데이터 검증에 실패했습니다.",
      400,
      metadataValidation.fieldErrors
    );
  }

  const excelParseOptions = metadata.excelParseOptions ?? {};
  const sheetName = toText(excelParseOptions.sheetName) || DEFAULT_SHEET_NAME;
  const headerRowIndex = toPositiveInteger(
    excelParseOptions.headerRowIndex,
    DEFAULT_HEADER_ROW_INDEX
  );
  const dataStartRowIndex = toPositiveInteger(
    excelParseOptions.dataStartRowIndex,
    DEFAULT_DATA_START_ROW_INDEX
  );

  let parsedRows: ReturnType<typeof extractRowsFromSheet>;

  try {
    parsedRows = extractRowsFromSheet({
      workbook,
      sheetName,
      headerRowIndex,
      dataStartRowIndex,
    });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "엑셀 데이터 해석에 실패했습니다.",
      400
    );
  }

  if (!parsedRows.valid) {
    return jsonError(
      "엑셀 점수표 검증에 실패했습니다.",
      400,
      parsedRows.fieldErrors
    );
  }

  try {
    const resolvedRule = await resolveRuleId(metadata);

    const result = await prisma.$transaction(async (tx) => {
      const scoreTableModel = getPrismaDelegate<ScoreTableDelegate>(
        tx,
        "universityConversionScoreTable"
      );
      const scoreTableRowModel = getPrismaDelegate<ScoreTableRowDelegate>(
        tx,
        "universityConversionScoreTableRow"
      );
      const scoreTableBindingModel = getPrismaDelegate<ScoreTableBindingDelegate>(
        tx,
        "universityConversionRuleScoreTableBinding"
      );

      const scoreTable = await scoreTableModel.upsert({
        where: { code: metadata.table.code },
        update: {
          name: metadata.table.name,
          description: metadata.table.description || null,
          sourceType: metadata.table.sourceType || "excel",
          isActive: true,
        },
        create: {
          code: metadata.table.code,
          name: metadata.table.name,
          description: metadata.table.description || null,
          sourceType: metadata.table.sourceType || "excel",
          isActive: true,
        },
        select: { id: true },
      });

      await scoreTableRowModel.deleteMany({
        where: { tableId: scoreTable.id },
      });

      await scoreTableRowModel.createMany({
        data: parsedRows.rows.map((row) => ({
          tableId: scoreTable.id,
          minScore: row.minScore,
          maxScore: row.maxScore,
          finalGrade: row.finalGrade,
          score1000: row.score1000,
          score700: row.score700,
          score400: row.score400,
          score200: row.score200,
          score150: row.score150,
          sortOrder: row.sortOrder,
        })),
      });

      const scoreTableBindingPayload = buildScoreTableBindingPayload(
        metadata.binding
      );

      const binding = await scoreTableBindingModel.upsert({
        where: { ruleId: resolvedRule.ruleId },
        update: {
          scoreTableId: scoreTable.id,
          applyMode: scoreTableBindingPayload.applyMode,
          sourceMetric: scoreTableBindingPayload.sourceMetric,
          baseColumn: scoreTableBindingPayload.baseColumn,
        },
        create: {
          ruleId: resolvedRule.ruleId,
          scoreTableId: scoreTable.id,
          applyMode: scoreTableBindingPayload.applyMode,
          sourceMetric: scoreTableBindingPayload.sourceMetric,
          baseColumn: scoreTableBindingPayload.baseColumn,
        },
        select: { id: true },
      });

      const rule = await tx.universityConversionRule.findUnique({
        where: { id: resolvedRule.ruleId },
        select: {
          id: true,
          rawPayload: true,
          linkedTestSet: {
            include: {
              scoreRows: {
                orderBy: {
                  sortOrder: "asc",
                },
              },
            },
          },
        },
      });

      if (!rule) {
        throw new Error("점수표를 연결할 환산 규칙을 찾을 수 없습니다.");
      }

      const rawPayloadWithScoreTable = buildRawPayloadWithUploadedScoreTable(
        rule.rawPayload,
        metadata.binding,
        parsedRows.rows
      );

      if (rawPayloadWithScoreTable) {
        const ruleUpdateData: Record<string, unknown> = {
          rawPayload: rawPayloadWithScoreTable,
        };

        const linkedTestSet = rule.linkedTestSet as RecalculationLinkedTestSetRecord;

        if (linkedTestSet) {
          const calculatedAttendance = await resolveStoredAttendanceForCalculation(
            tx,
            linkedTestSet.userId
          );

          const recalculatedSummary =
            calculateUniversityConversionSummaryFromTestSet({
              payload: rawPayloadWithScoreTable,
              scoreRows: linkedTestSet.scoreRows,
              attendance: calculatedAttendance,
            });

          const nextRawPayload = buildRawPayloadWithCalculatedSummary(
            rawPayloadWithScoreTable,
            recalculatedSummary,
            linkedTestSet,
            calculatedAttendance
          );

          ruleUpdateData.rawPayload = nextRawPayload;
          ruleUpdateData.linkedTestRowCount = linkedTestSet.scoreRows.length;
          ruleUpdateData.attendanceIncluded =
            hasAttendanceCalculationValues(calculatedAttendance);
          ruleUpdateData.calculatedCommonScore = recalculatedSummary.commonScore;
          ruleUpdateData.calculatedCareerContributionScore =
            recalculatedSummary.careerContributionScore;
          ruleUpdateData.calculatedAttendanceScore =
            recalculatedSummary.attendanceScore;
          ruleUpdateData.calculatedFinalScore = recalculatedSummary.finalScore;
        }

        await tx.universityConversionRule.update({
          where: { id: resolvedRule.ruleId },
          data: ruleUpdateData,
        });
      }

      return {
        ruleId: resolvedRule.ruleId,
        scoreTableId: scoreTable.id,
        bindingId: binding.id,
        importedRowCount: parsedRows.rows.length,
        targetValues: resolvedRule.targetValues,
      };
    });

    return jsonSuccess(result);
  } catch (error) {
    return jsonError(
      error instanceof Error
        ? error.message
        : "점수표 업로드 처리 중 서버 오류가 발생했습니다.",
      500
    );
  }
}
