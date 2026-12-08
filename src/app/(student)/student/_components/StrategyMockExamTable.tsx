"use client";

import { useEffect, useMemo, useState } from "react";

type SavedMockExamRecord = {
  id: string;
  examYear: number | string;
  examMonth: number | string;
  gradeLevel: string | number | null;
  koreanSubject?: string | null;
  koreanStandardScore?: number | string | null;
  koreanPercentile?: number | string | null;
  koreanGrade?: number | string | null;
  mathSubject?: string | null;
  mathStandardScore?: number | string | null;
  mathPercentile?: number | string | null;
  mathGrade?: number | string | null;
  englishGrade?: number | string | null;
  koreanHistoryGrade?: number | string | null;
  inquiry1Subject?: string | null;
  inquiry1StandardScore?: number | string | null;
  inquiry1Percentile?: number | string | null;
  inquiry1Grade?: number | string | null;
  inquiry2Subject?: string | null;
  inquiry2StandardScore?: number | string | null;
  inquiry2Percentile?: number | string | null;
  inquiry2Grade?: number | string | null;
  secondLanguageSubject?: string | null;
  secondLanguageGrade?: number | string | null;
  createdAt?: string | null;
};

function txt(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function cell(value: unknown): string {
  const v = txt(value);
  return v.length > 0 ? v : "-";
}

function examOrder(a: SavedMockExamRecord, b: SavedMockExamRecord): number {
  const ay = Number(txt(a.examYear)) || 0;
  const by = Number(txt(b.examYear)) || 0;
  if (ay !== by) return ay - by;
  const am = Number(txt(a.examMonth)) || 0;
  const bm = Number(txt(b.examMonth)) || 0;
  return am - bm;
}

const GROUP_STYLES = {
  history: "bg-amber-50 text-amber-800 border-amber-200",
  korean: "bg-blue-50 text-blue-800 border-blue-200",
  math: "bg-violet-50 text-violet-800 border-violet-200",
  english: "bg-emerald-50 text-emerald-800 border-emerald-200",
  inquiry1: "bg-cyan-50 text-cyan-800 border-cyan-200",
  inquiry2: "bg-teal-50 text-teal-800 border-teal-200",
  second: "bg-rose-50 text-rose-800 border-rose-200",
} as const;

const SUB_HEAD = "border border-slate-200 bg-white/70 px-1 py-1 text-[9.5px] font-bold text-slate-500";

export default function StrategyMockExamTable() {
  const [records, setRecords] = useState<SavedMockExamRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function load() {
      try {
        const response = await fetch("/api/student/mock-exams", {
          method: "GET",
          cache: "no-store",
        });

        const contentType = response.headers.get("content-type") ?? "";
        if (!contentType.includes("application/json")) {
          throw new Error("모의고사 성적 API 응답을 읽을 수 없습니다.");
        }

        const payload = (await response.json().catch(() => null)) as
          | { records?: SavedMockExamRecord[]; items?: SavedMockExamRecord[]; message?: string }
          | SavedMockExamRecord[]
          | null;

        if (!isMounted) return;

        if (payload && !Array.isArray(payload) && payload.message && !payload.records && !payload.items) {
          throw new Error(payload.message);
        }

        const next = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.records)
            ? payload.records
            : Array.isArray(payload?.items)
              ? payload.items
              : [];

        setRecords(next);
      } catch (error) {
        if (!isMounted) return;
        setErrorMessage(
          error instanceof Error ? error.message : "모의고사 성적을 불러오지 못했습니다.",
        );
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void load();

    return () => {
      isMounted = false;
    };
  }, []);

  const sorted = useMemo(() => [...records].sort(examOrder), [records]);

  const gradeAverage = useMemo(() => {
    const values = sorted
      .flatMap((r) => [r.koreanGrade, r.mathGrade, r.englishGrade])
      .map((v) => Number(txt(v)))
      .filter((v) => Number.isFinite(v) && v > 0);
    if (values.length === 0) return "-";
    const total = values.reduce((sum, v) => sum + v, 0);
    return (total / values.length).toFixed(2);
  }, [sorted]);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm font-semibold text-slate-500">
        모의고사 성적을 불러오는 중입니다.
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
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px] font-bold text-slate-700">
          입력한 모의고사{" "}
          <span className="font-black text-[#1652d8]">{sorted.length}회</span>
        </div>
        <div className="text-[11px] font-semibold text-slate-500">
          평균 등급 <span className="font-extrabold text-slate-700">{sorted.length ? gradeAverage : "-"}</span>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-[12.5px] font-semibold text-slate-400">
          입력된 모의고사 성적이 없습니다.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-215 border-collapse text-[10.5px]">
            <thead>
              <tr className="text-center">
                <th rowSpan={2} className="border border-slate-200 bg-slate-100 px-1 py-1.5 text-[10px] font-extrabold text-slate-600">
                  학년
                </th>
                <th rowSpan={2} className="border border-slate-200 bg-slate-100 px-1 py-1.5 text-[10px] font-extrabold text-slate-600">
                  월
                </th>
                <th className={`border px-1 py-1.5 text-[10.5px] font-extrabold ${GROUP_STYLES.history}`}>
                  한국사
                </th>
                <th colSpan={3} className={`border px-1 py-1.5 text-[10.5px] font-extrabold ${GROUP_STYLES.korean}`}>
                  국어
                </th>
                <th colSpan={3} className={`border px-1 py-1.5 text-[10.5px] font-extrabold ${GROUP_STYLES.math}`}>
                  수학
                </th>
                <th className={`border px-1 py-1.5 text-[10.5px] font-extrabold ${GROUP_STYLES.english}`}>
                  영어
                </th>
                <th colSpan={4} className={`border px-1 py-1.5 text-[10.5px] font-extrabold ${GROUP_STYLES.inquiry1}`}>
                  탐구 1
                </th>
                <th colSpan={4} className={`border px-1 py-1.5 text-[10.5px] font-extrabold ${GROUP_STYLES.inquiry2}`}>
                  탐구 2
                </th>
                <th colSpan={2} className={`border px-1 py-1.5 text-[10.5px] font-extrabold ${GROUP_STYLES.second}`}>
                  제2외/한문
                </th>
              </tr>
              <tr className="text-center">
                <th className={SUB_HEAD}>등급</th>
                <th className={SUB_HEAD}>표준점수</th>
                <th className={SUB_HEAD}>백분위</th>
                <th className={SUB_HEAD}>등급</th>
                <th className={SUB_HEAD}>표준점수</th>
                <th className={SUB_HEAD}>백분위</th>
                <th className={SUB_HEAD}>등급</th>
                <th className={SUB_HEAD}>등급</th>
                <th className={SUB_HEAD}>선택과목</th>
                <th className={SUB_HEAD}>표준점수</th>
                <th className={SUB_HEAD}>백분위</th>
                <th className={SUB_HEAD}>등급</th>
                <th className={SUB_HEAD}>선택과목</th>
                <th className={SUB_HEAD}>표준점수</th>
                <th className={SUB_HEAD}>백분위</th>
                <th className={SUB_HEAD}>등급</th>
                <th className={SUB_HEAD}>선택과목</th>
                <th className={SUB_HEAD}>등급</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((row, index) => (
                <tr key={row.id ?? index} className="text-center odd:bg-white even:bg-slate-50/50">
                  <td className="border border-slate-100 px-1 py-1.5 font-bold text-slate-700">
                    {cell(row.gradeLevel)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 font-bold text-slate-700">
                    {cell(row.examMonth)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 font-semibold text-slate-700">
                    {cell(row.koreanHistoryGrade)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-slate-600">
                    {cell(row.koreanStandardScore)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-slate-600">
                    {cell(row.koreanPercentile)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 font-extrabold text-blue-700">
                    {cell(row.koreanGrade)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-slate-600">
                    {cell(row.mathStandardScore)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-slate-600">
                    {cell(row.mathPercentile)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 font-extrabold text-violet-700">
                    {cell(row.mathGrade)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 font-extrabold text-emerald-700">
                    {cell(row.englishGrade)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-left font-semibold text-cyan-800">
                    {cell(row.inquiry1Subject)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-slate-600">
                    {cell(row.inquiry1StandardScore)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-slate-600">
                    {cell(row.inquiry1Percentile)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 font-extrabold text-cyan-700">
                    {cell(row.inquiry1Grade)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-left font-semibold text-teal-800">
                    {cell(row.inquiry2Subject)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-slate-600">
                    {cell(row.inquiry2StandardScore)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-slate-600">
                    {cell(row.inquiry2Percentile)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 font-extrabold text-teal-700">
                    {cell(row.inquiry2Grade)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 text-left font-semibold text-rose-800">
                    {cell(row.secondLanguageSubject)}
                  </td>
                  <td className="border border-slate-100 px-1 py-1.5 font-extrabold text-rose-700">
                    {cell(row.secondLanguageGrade)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
