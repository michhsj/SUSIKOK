"use client";

import { useEffect, useState } from "react";

type SavedGradeRow = {
  academicTerm?: string;
  subjectGroup?: string;
  completionType?: string;
  subjectName?: string;
  credits?: string | number;
  rawScore?: string | number;
  averageScore?: string | number;
  grade?: string | number;
  achievement?: string;
  enrolledStudentCount?: string | number;
  achievementARatio?: string | number;
  achievementBRatio?: string | number;
  achievementCRatio?: string | number;
  achievementDRatio?: string | number;
  achievementERatio?: string | number;
};

type ManualGetResponse = {
  success?: boolean;
  exists?: boolean;
  isConfirmed?: boolean;
  inputMethod?: "MANUAL" | "EXCEL" | null;
  rows?: SavedGradeRow[];
  rowsByTerm?: Record<string, SavedGradeRow[]>;
  lockedTerms?: string[];
  message?: string;
};

const ACADEMIC_TERMS = [
  "1학년 1학기",
  "1학년 2학기",
  "2학년 1학기",
  "2학년 2학기",
  "3학년 1학기",
  "3학년 2학기",
] as const;

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  const result = String(value).trim();
  return result === "0" ? "0" : result;
}

function display(value: unknown): string {
  const result = text(value);
  return result.length > 0 ? result : "-";
}

function groupByTerm(payload: ManualGetResponse | null): Record<string, SavedGradeRow[]> {
  const grouped: Record<string, SavedGradeRow[]> = {};

  for (const term of ACADEMIC_TERMS) {
    const direct = payload?.rowsByTerm?.[term];
    grouped[term] = Array.isArray(direct) ? direct : [];
  }

  // rowsByTerm이 없고 rows만 내려오는 응답도 처리합니다.
  if (Array.isArray(payload?.rows)) {
    for (const row of payload.rows) {
      const term = text(row.academicTerm);
      if (!(ACADEMIC_TERMS as readonly string[]).includes(term)) continue;
      if (grouped[term].length === 0 || !payload?.rowsByTerm) {
        grouped[term].push(row);
      }
    }
  }

  return grouped;
}

function averageGrade(rows: SavedGradeRow[]): string {
  const values = rows
    .map((row) => Number(text(row.grade)))
    .filter((value) => Number.isFinite(value) && value > 0);

  if (values.length === 0) return "-";
  const total = values.reduce((sum, value) => sum + value, 0);
  return (total / values.length).toFixed(2);
}

function sumCredits(rows: SavedGradeRow[]): string {
  const values = rows
    .map((row) => Number(text(row.credits)))
    .filter((value) => Number.isFinite(value) && value > 0);

  if (values.length === 0) return "-";
  const total = values.reduce((sum, value) => sum + value, 0);
  return Number.isInteger(total) ? String(total) : total.toFixed(1);
}

export default function StrategyRecordTable() {
  const [grouped, setGrouped] = useState<Record<string, SavedGradeRow[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [lockedTerms, setLockedTerms] = useState<string[]>([]);
  const [inputMethod, setInputMethod] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadRecords() {
      try {
        const manualResponse = await fetch("/api/student-records/manual", {
          method: "GET",
          cache: "no-store",
        });

        const manualType = manualResponse.headers.get("content-type") ?? "";
        if (!manualType.includes("application/json")) {
          throw new Error("내신 성적 API 응답을 읽을 수 없습니다.");
        }

        const manualPayload = (await manualResponse.json().catch(() => null)) as
          | ManualGetResponse
          | null;

        if (!isMounted) return;

        if (manualPayload && manualPayload.success === false) {
          throw new Error(manualPayload.message ?? "내신 성적을 불러오지 못했습니다.");
        }

        const manualGrouped = groupByTerm(manualPayload);
        const manualCount = Object.values(manualGrouped).reduce(
          (sum, rows) => sum + rows.length,
          0,
        );

        // 엑셀 업로드 건은 manual API 가 빈 배열을 돌려주므로 excel API 를 함께 확인합니다.
        if (manualCount === 0) {
          const excelResponse = await fetch("/api/student-records/excel", {
            method: "GET",
            cache: "no-store",
          });

          const excelType = excelResponse.headers.get("content-type") ?? "";

          if (!isMounted) return;

          if (excelType.includes("application/json")) {
            const excelPayload = (await excelResponse.json().catch(() => null)) as
              | { success?: boolean; rows?: SavedGradeRow[]; inputMethod?: string | null }
              | null;

            const excelRows = Array.isArray(excelPayload?.rows) ? excelPayload.rows : [];

            if (excelRows.length > 0) {
              const excelGrouped: Record<string, SavedGradeRow[]> = {};
              for (const term of ACADEMIC_TERMS) excelGrouped[term] = [];
              for (const row of excelRows) {
                const term = text(row.academicTerm);
                if ((ACADEMIC_TERMS as readonly string[]).includes(term)) {
                  excelGrouped[term].push(row);
                }
              }

              setGrouped(excelGrouped);
              setLockedTerms(
                ACADEMIC_TERMS.filter((term) => excelGrouped[term].length > 0),
              );
              setInputMethod("EXCEL");
              return;
            }
          }
        }

        setGrouped(manualGrouped);
        setLockedTerms(
          Array.isArray(manualPayload?.lockedTerms) ? manualPayload.lockedTerms : [],
        );
        setInputMethod(manualPayload?.inputMethod ?? null);
      } catch (error) {
        if (!isMounted) return;
        setErrorMessage(
          error instanceof Error ? error.message : "내신 성적을 불러오지 못했습니다.",
        );
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void loadRecords();

    return () => {
      isMounted = false;
    };
  }, []);

  const totalRows = Object.values(grouped).reduce((sum, rows) => sum + rows.length, 0);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm font-semibold text-slate-500">
        저장된 내신 성적을 불러오는 중입니다.
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
        {errorMessage}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3 lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px] font-bold text-slate-700">
          저장된 내신 성적{" "}
          <span className="font-black text-[#1652d8]">{totalRows}과목</span>
        </div>
        <div className="text-[11px] font-semibold text-slate-500">
          {inputMethod === "EXCEL" ? "엑셀 업로드" : inputMethod === "MANUAL" ? "직접 입력" : "미입력"}
          {" · "}6개 학기 · 평균 등급과 이수 학점 합계를 함께 표시합니다.
        </div>
      </div>

        <div className="strategy-print-2col mt-3 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
        {ACADEMIC_TERMS.map((term) => {
          const rows = grouped[term] ?? [];
          const isLocked = lockedTerms.includes(term);

          return (
            <div key={term} className="min-w-0 rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-2.5 py-2">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-extrabold text-blue-700">
                    {term}
                  </span>
                  {isLocked ? (
                    <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                      저장 완료
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                      미저장
                    </span>
                  )}
                </div>

                <div className="text-[10.5px] font-bold text-slate-500">
                  {rows.length}과목 · 평균 {averageGrade(rows)} · {sumCredits(rows)}학점
                </div>
              </div>

              {rows.length === 0 ? (
                <div className="px-3 py-6 text-center text-[11.5px] font-semibold text-slate-400">
                  저장된 성적이 없습니다.
                </div>
              ) : (
                <div className="min-w-0">
  <table
    className="w-full table-fixed border-collapse text-[10px]"
    style={{
      whiteSpace: "normal",
      overflowWrap: "anywhere",
    }}
  >
                    <colgroup>
                      <col style={{ width: "4%" }} />
                      <col style={{ width: "9%" }} />
                      <col style={{ width: "9%" }} />
                      <col style={{ width: "22%" }} />
                      <col style={{ width: "5%" }} />
                      <col style={{ width: "6%" }} />
                      <col style={{ width: "6%" }} />
                      <col style={{ width: "5%" }} />
                      <col style={{ width: "4.5%" }} />
                      <col style={{ width: "4.5%" }} />
                      <col style={{ width: "4.5%" }} />
                      <col style={{ width: "4.5%" }} />
                      <col style={{ width: "4.5%" }} />
                      <col style={{ width: "6%" }} />
                      <col style={{ width: "6%" }} />
                    </colgroup>
                    <thead>
                      <tr className="bg-slate-50 text-center font-extrabold text-slate-500">
                        <th className="border-b border-slate-200 px-0.5 py-1">#</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">교과</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">이수</th>
                        <th className="border-b border-slate-200 px-0.5 py-1 text-left">과목명</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">학점</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">원점수</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">평균</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">성취</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">A</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">B</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">C</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">D</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">E</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">석차</th>
                        <th className="border-b border-slate-200 px-0.5 py-1">수강</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, rowIndex) => (
                        <tr key={`${term}-${rowIndex}`} className="border-b border-slate-100 text-center">
                          <td className="px-0.5 py-1 font-bold text-slate-400">{rowIndex + 1}</td>
                          <td className="truncate px-0.5 py-1 text-slate-600">{display(row.subjectGroup)}</td>
                          <td className="truncate px-0.5 py-1 text-slate-600">{display(row.completionType)}</td>
                          <td className="truncate px-1 py-1 text-left font-semibold text-slate-800">
                            {display(row.subjectName)}
                          </td>
                          <td className="px-0.5 py-1 text-slate-600">{display(row.credits)}</td>
                          <td className="px-0.5 py-1 text-slate-600">{display(row.rawScore)}</td>
                          <td className="px-0.5 py-1 text-slate-600">{display(row.averageScore)}</td>
                          <td className="px-0.5 py-1 font-bold text-slate-700">{display(row.achievement)}</td>
                          <td className="px-0.5 py-1 text-slate-500">{display(row.achievementARatio)}</td>
                          <td className="px-0.5 py-1 text-slate-500">{display(row.achievementBRatio)}</td>
                          <td className="px-0.5 py-1 text-slate-500">{display(row.achievementCRatio)}</td>
                          <td className="px-0.5 py-1 text-slate-500">{display(row.achievementDRatio)}</td>
                          <td className="px-0.5 py-1 text-slate-500">{display(row.achievementERatio)}</td>
                          <td className="px-0.5 py-1 font-extrabold text-blue-700">{display(row.grade)}</td>
                          <td className="px-0.5 py-1 text-slate-500">{display(row.enrolledStudentCount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
