"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";

type GradeRow = {
  id: number;
  subjectGroup: string;
  completionType: string;
  subjectName: string;
  credits: string;
  rawScore: string;
  averageScore: string;
  standardDeviation: string;
  grade: string;
  achievement: string;
  enrolledStudentCount: string;
  achievementARatio: string;
  achievementBRatio: string;
  achievementCRatio: string;
  achievementDRatio: string;
  achievementERatio: string;
};

type EditableGradeField = Exclude<keyof GradeRow, "id">;

type SavedGradeRow = {
  academicTerm?: string;
  subjectGroup?: string;
  completionType?: string;
  subjectName?: string;
  credits?: string;
  rawScore?: string;
  averageScore?: string;
  standardDeviation?: string;
  grade?: string;
  achievement?: string;
  enrolledStudentCount?: string;
  achievementARatio?: string;
  achievementBRatio?: string;
  achievementCRatio?: string;
  achievementDRatio?: string;
  achievementERatio?: string;
};

type PageMessage = {
  tone: "success" | "error";
  text: string;
};

type SubjectGroupOption = {
  id: string;
  name: string;
};

type CompletionTypeOption = {
  id: string;
  name: string;
};

type SubjectCatalogItem = {
  id: string;
  subjectGroup: string;
  completionType: string;
  subjectName: string;
};

type ManualGetResponse = {
  success: boolean;
  exists?: boolean;
  isConfirmed?: boolean;
  inputMethod?: "MANUAL" | "EXCEL" | null;
  rows?: SavedGradeRow[];
  rowsByTerm?: Record<string, SavedGradeRow[]>;
  lockedTerms?: string[];
  message?: string;
};

type TermRowsState = Record<string, GradeRow[]>;
type TermNextIdState = Record<string, number>;
type TermMessageState = Record<string, PageMessage | null>;
type ExpandedTermState = Record<string, boolean>;

const ACADEMIC_TERMS = [
  "1학년 1학기",
  "1학년 2학기",
  "2학년 1학기",
  "2학년 2학기",
  "3학년 1학기",
  "3학년 2학기",
] as const;

const ACHIEVEMENTS = ["A", "B", "C", "D", "E", "P"] as const;
const INITIAL_ROW_COUNT = 10;

function createEmptyRow(id: number): GradeRow {
  return {
    id,
    subjectGroup: "",
    completionType: "",
    subjectName: "",
    credits: "",
    rawScore: "",
    averageScore: "",
    standardDeviation: "",
    grade: "",
    achievement: "",
    enrolledStudentCount: "",
    achievementARatio: "",
    achievementBRatio: "",
    achievementCRatio: "",
    achievementDRatio: "",
    achievementERatio: "",
  };
}

function createInitialRows(count: number) {
  return Array.from({ length: count }, (_, index) => createEmptyRow(index + 1));
}

function createInitialTermRowsMap(): TermRowsState {
  return Object.fromEntries(
    ACADEMIC_TERMS.map((term) => [term, createInitialRows(INITIAL_ROW_COUNT)])
  );
}

function createInitialNextIdMap(): TermNextIdState {
  return Object.fromEntries(ACADEMIC_TERMS.map((term) => [term, INITIAL_ROW_COUNT + 1]));
}

function createInitialTermMessageMap(): TermMessageState {
  return Object.fromEntries(ACADEMIC_TERMS.map((term) => [term, null]));
}

function createInitialExpandedMap(): ExpandedTermState {
  return Object.fromEntries(ACADEMIC_TERMS.map((term, index) => [term, index === 0]));
}

function isFilledRow(row: GradeRow) {
  return (
    row.subjectGroup ||
    row.completionType ||
    row.subjectName ||
    row.credits ||
    row.rawScore ||
    row.averageScore ||
    row.standardDeviation ||
    row.grade ||
    row.achievement ||
    row.enrolledStudentCount ||
    row.achievementARatio ||
    row.achievementBRatio ||
    row.achievementCRatio ||
    row.achievementDRatio ||
    row.achievementERatio
  );
}

function dedupeStrings(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function getAvailableCompletionTypesBySubjectGroup(
  subjectGroup: string,
  completionTypes: CompletionTypeOption[],
  subjectCatalog: SubjectCatalogItem[]
) {
  if (!subjectGroup) {
    return completionTypes.map((item) => item.name);
  }

  const names = subjectCatalog
    .filter((item) => item.subjectGroup === subjectGroup)
    .map((item) => item.completionType);

  return dedupeStrings(names);
}

function buildRowsFromSaved(savedRows: SavedGradeRow[]) {
  return savedRows.map((row, index) => ({
    id: index + 1,
    subjectGroup: row.subjectGroup ?? "",
    completionType: row.completionType ?? "",
    subjectName: row.subjectName ?? "",
    credits: String(row.credits ?? ""),
    rawScore: String(row.rawScore ?? ""),
    averageScore: String(row.averageScore ?? ""),
    standardDeviation: String(row.standardDeviation ?? ""),
    grade: String(row.grade ?? ""),
    achievement: row.achievement ?? "",
    enrolledStudentCount: String(row.enrolledStudentCount ?? ""),
    achievementARatio: String(row.achievementARatio ?? ""),
    achievementBRatio: String(row.achievementBRatio ?? ""),
    achievementCRatio: String(row.achievementCRatio ?? ""),
    achievementDRatio: String(row.achievementDRatio ?? ""),
    achievementERatio: String(row.achievementERatio ?? ""),
  }));
}

function compactInputClassName(disabled = false) {
  return [
    "w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[12px] text-slate-800 placeholder:text-slate-400",
    disabled ? "disabled:bg-slate-50 disabled:text-slate-500" : "",
  ].join(" ");
}

function groupSavedRowsByTerm(result: ManualGetResponse) {
  if (result.rowsByTerm && typeof result.rowsByTerm === "object") {
    return Object.fromEntries(
      ACADEMIC_TERMS.map((term) => [term, Array.isArray(result.rowsByTerm?.[term]) ? result.rowsByTerm?.[term] ?? [] : []])
    ) as Record<string, SavedGradeRow[]>;
  }

  const grouped: Record<string, SavedGradeRow[]> = Object.fromEntries(
    ACADEMIC_TERMS.map((term) => [term, []])
  );

  for (const row of Array.isArray(result.rows) ? result.rows : []) {
    const term = row.academicTerm ?? "";
    if (term && grouped[term]) {
      grouped[term].push(row);
    }
  }

  return grouped;
}

function buildPayloadRow(term: string, row: GradeRow) {
  return {
    academicTerm: term,
    subjectGroup: row.subjectGroup,
    completionType: row.completionType,
    subjectName: row.subjectName,
    credits: row.credits,
    rawScore: row.rawScore,
    averageScore: row.averageScore,
    standardDeviation: row.standardDeviation,
    grade: row.grade,
    achievement: row.achievement,
    enrolledStudentCount: row.enrolledStudentCount,
    achievementARatio: row.achievementARatio,
    achievementBRatio: row.achievementBRatio,
    achievementCRatio: row.achievementCRatio,
    achievementDRatio: row.achievementDRatio,
    achievementERatio: row.achievementERatio,
  };
}

export default function StudentRecordsManualPage() {
  const [rowsByTerm, setRowsByTerm] = useState<TermRowsState>(() => createInitialTermRowsMap());
  const [nextIdByTerm, setNextIdByTerm] = useState<TermNextIdState>(() => createInitialNextIdMap());
  const [termMessages, setTermMessages] = useState<TermMessageState>(() => createInitialTermMessageMap());
  const [expandedTerms, setExpandedTerms] = useState<ExpandedTermState>(() => createInitialExpandedMap());
  const [globalMessage, setGlobalMessage] = useState<PageMessage | null>(null);
  const [confirmedTerms, setConfirmedTerms] = useState<string[]>([]);
  const [savingTerm, setSavingTerm] = useState<string | null>(null);
  const [isLoadingSavedRows, setIsLoadingSavedRows] = useState(true);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [lockedInputMethod, setLockedInputMethod] = useState<"EXCEL" | null>(null);
  const [subjectGroups, setSubjectGroups] = useState<SubjectGroupOption[]>([]);
  const [completionTypes, setCompletionTypes] = useState<CompletionTypeOption[]>([]);
  const [subjectCatalog, setSubjectCatalog] = useState<SubjectCatalogItem[]>([]);

  const isPageBusy = isLoadingOptions || isLoadingSavedRows;

  useEffect(() => {
    let isMounted = true;

    async function loadInitialData() {
      try {
        setIsLoadingOptions(true);
        setIsLoadingSavedRows(true);
        setGlobalMessage(null);

        const [optionsResponse, savedResponse] = await Promise.all([
          fetch("/api/student-records/options", {
            method: "GET",
            cache: "no-store",
          }),
          fetch("/api/student-records/manual", {
            method: "GET",
            cache: "no-store",
          }),
        ]);

        const optionsResult = await optionsResponse.json().catch(() => null);
        const savedResult = (await savedResponse.json().catch(() => null)) as ManualGetResponse | null;

        if (!isMounted) return;

        if (optionsResponse.ok && optionsResult?.success) {
          setSubjectGroups(Array.isArray(optionsResult.subjectGroups) ? optionsResult.subjectGroups : []);
          setCompletionTypes(
            Array.isArray(optionsResult.completionTypes) ? optionsResult.completionTypes : []
          );
          setSubjectCatalog(Array.isArray(optionsResult.subjectCatalog) ? optionsResult.subjectCatalog : []);
        } else {
          setGlobalMessage({
            tone: "error",
            text: optionsResult?.message || "직접입력 옵션 정보를 불러오지 못했습니다.",
          });
        }

        if (savedResponse.ok && savedResult?.success) {
          if (savedResult.inputMethod === "EXCEL") {
            setLockedInputMethod("EXCEL");
          } else {
            setLockedInputMethod(null);
            const grouped = groupSavedRowsByTerm(savedResult);
            const lockedTerms = Array.isArray(savedResult.lockedTerms)
              ? savedResult.lockedTerms.filter((term) => ACADEMIC_TERMS.includes(term as (typeof ACADEMIC_TERMS)[number]))
              : Object.entries(grouped)
                  .filter(([, rows]) => rows.length > 0)
                  .map(([term]) => term);

            setConfirmedTerms(lockedTerms);
            setRowsByTerm(
              Object.fromEntries(
                ACADEMIC_TERMS.map((term) => {
                  const savedRows = grouped[term] ?? [];
                  const mappedRows = savedRows.length > 0 ? buildRowsFromSaved(savedRows) : createInitialRows(INITIAL_ROW_COUNT);
                  return [term, mappedRows];
                })
              )
            );
            setNextIdByTerm(
              Object.fromEntries(
                ACADEMIC_TERMS.map((term) => {
                  const savedRows = grouped[term] ?? [];
                  const nextId = savedRows.length > 0 ? savedRows.length + 1 : INITIAL_ROW_COUNT + 1;
                  return [term, nextId];
                })
              )
            );
            setExpandedTerms((prev) => ({
              ...prev,
              ...Object.fromEntries(ACADEMIC_TERMS.map((term, index) => [term, lockedTerms.includes(term) ? false : index === 0])),
            }));
          }
        } else if (!savedResponse.ok && savedResult?.message) {
          setGlobalMessage({ tone: "error", text: savedResult.message });
        }
      } catch (error) {
        if (!isMounted) return;

        setGlobalMessage({
          tone: "error",
          text:
            error instanceof Error
              ? error.message
              : "직접입력 페이지 정보를 불러오는 중 오류가 발생했습니다.",
        });
      } finally {
        if (isMounted) {
          setIsLoadingOptions(false);
          setIsLoadingSavedRows(false);
        }
      }
    }

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, []);

  function getAvailableSubjectNames(row: GradeRow) {
    if (!row.subjectGroup || !row.completionType) {
      return [];
    }

    const names = subjectCatalog
      .filter(
        (item) =>
          item.subjectGroup === row.subjectGroup &&
          item.completionType === row.completionType
      )
      .map((item) => item.subjectName);

    return Array.from(new Set(names));
  }

  function setTermMessage(term: string, message: PageMessage | null) {
    setTermMessages((prev) => ({ ...prev, [term]: message }));
  }

  function handleToggleTerm(term: string) {
    setExpandedTerms((prev) => ({
      ...prev,
      [term]: !prev[term],
    }));
  }

  function handleChange(term: string, id: number, field: EditableGradeField, value: string) {
    if (lockedInputMethod === "EXCEL" || confirmedTerms.includes(term) || savingTerm === term || isPageBusy) {
      return;
    }

    setRowsByTerm((prev) => ({
      ...prev,
      [term]: prev[term].map((row) => {
        if (row.id !== id) return row;

        if (field === "subjectGroup") {
          return {
            ...row,
            subjectGroup: value,
            completionType: "",
            subjectName: "",
          };
        }

        if (field === "completionType") {
          return {
            ...row,
            completionType: value,
            subjectName: "",
          };
        }

        return { ...row, [field]: value };
      }),
    }));

    setTermMessage(term, null);
    setGlobalMessage((prev) => (prev?.tone === "error" ? null : prev));
  }

  function handleAddRow(term: string) {
    if (lockedInputMethod === "EXCEL" || confirmedTerms.includes(term) || savingTerm === term || isPageBusy) {
      return;
    }

    const nextId = nextIdByTerm[term] ?? 1;

    setRowsByTerm((prev) => ({
      ...prev,
      [term]: [...prev[term], createEmptyRow(nextId)],
    }));
    setNextIdByTerm((prev) => ({
      ...prev,
      [term]: nextId + 1,
    }));
    setExpandedTerms((prev) => ({
      ...prev,
      [term]: true,
    }));
    setTermMessage(term, null);
  }

  function handleDeleteRow(term: string, id: number) {
    const termRows = rowsByTerm[term] ?? [];

    if (
      lockedInputMethod === "EXCEL" ||
      confirmedTerms.includes(term) ||
      savingTerm === term ||
      isPageBusy ||
      termRows.length === 1
    ) {
      return;
    }

    setRowsByTerm((prev) => ({
      ...prev,
      [term]: prev[term].filter((row) => row.id !== id),
    }));
  }

  function validateRows(term: string, targetRows: GradeRow[]) {
    if (targetRows.length === 0) {
      return `${term}에 최소 1개 이상의 성적 행을 입력해 주세요.`;
    }

    for (let index = 0; index < targetRows.length; index += 1) {
      const row = targetRows[index];

      if (!row.subjectGroup) {
        return `${term} ${index + 1}번째 입력 행의 교과를 선택해 주세요.`;
      }
      if (!row.completionType) {
        return `${term} ${index + 1}번째 입력 행의 이수구분을 선택해 주세요.`;
      }
      if (!row.subjectName.trim()) {
        return `${term} ${index + 1}번째 입력 행의 과목명을 입력해 주세요.`;
      }
      if (!row.credits.trim()) {
        return `${term} ${index + 1}번째 입력 행의 학점을 입력해 주세요.`;
      }
      if (!row.achievement) {
        return `${term} ${index + 1}번째 입력 행의 성취도를 선택해 주세요.`;
      }
    }

    return null;
  }

  async function handleSaveTerm(term: string) {
    if (lockedInputMethod === "EXCEL" || confirmedTerms.includes(term) || savingTerm || isPageBusy) {
      return;
    }

    const termRows = rowsByTerm[term] ?? [];
    const filledRows = termRows.filter(isFilledRow);
    const validationMessage = validateRows(term, filledRows);

    if (validationMessage) {
      setTermMessage(term, {
        tone: "error",
        text: validationMessage,
      });
      return;
    }

    setSavingTerm(term);
    setTermMessage(term, null);
    setGlobalMessage(null);

    try {
      const response = await fetch("/api/student-records/manual", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          academicTerm: term,
          rows: filledRows.map((row) => buildPayloadRow(term, row)),
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(result?.message || `${term} 성적 저장 중 오류가 발생했습니다.`);
      }

      setConfirmedTerms((prev) => Array.from(new Set([...prev, term])));
      setRowsByTerm((prev) => ({
        ...prev,
        [term]: filledRows.map((row, index) => ({ ...row, id: index + 1 })),
      }));
      setNextIdByTerm((prev) => ({
        ...prev,
        [term]: filledRows.length + 1,
      }));
      setExpandedTerms((prev) => ({
        ...prev,
        [term]: false,
      }));
      setTermMessage(term, {
        tone: "success",
        text: `${term} 성적이 저장되었습니다. 저장 후에는 수정할 수 없습니다.`,
      });
      setGlobalMessage({
        tone: "success",
        text: `${term} 성적이 저장되었습니다. 성적 보기 버튼으로 조회할 수 있습니다.`,
      });
    } catch (error) {
      setTermMessage(term, {
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : `${term} 성적 저장 중 오류가 발생했습니다.`,
      });
    } finally {
      setSavingTerm(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-4xl border border-slate-200 bg-white p-6 shadow-sm lg:p-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <Link
                href="/student/records"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
              >
                ← 뒤로
              </Link>
              <div className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                내신성적 입력 · 직접 입력
              </div>
            </div>

            <div className="mt-5">
              <h1 className="text-2xl font-extrabold text-slate-950">내신 성적 직접 입력</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                각 학년학기 섹션은 펼침 방식으로 성적을 입력하고, 저장 후에는 성적 보기로 다시 조회할 수 있습니다.
                저장 완료된 학기는 수정할 수 없습니다.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center justify-center rounded-xl bg-[linear-gradient(135deg,#1e3a8a_0%,#2563eb_100%)] px-4 py-2 text-sm font-extrabold text-white shadow-sm">
            학기별 저장 방식
          </div>
        </div>

        {globalMessage && (
          <div
            className={`mt-6 rounded-2xl px-4 py-3 text-sm font-semibold ${
              globalMessage.tone === "success"
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {globalMessage.text}
          </div>
        )}

        {lockedInputMethod === "EXCEL" && (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
            이미 엑셀 업로드로 최종 확정된 내신 성적이 있어 직접 입력을 사용할 수 없습니다.
          </div>
        )}
      </section>

      <section className="rounded-4xl border border-slate-200 bg-white p-4 shadow-sm lg:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-950">학기별 내신 성적 입력</h2>
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800">
            기본 입력행 10개
          </div>
        </div>

        {isLoadingSavedRows && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
            저장된 내신 성적을 불러오는 중입니다.
          </div>
        )}

        <div className="mt-5 space-y-6">
          {ACADEMIC_TERMS.map((term, index) => {
            const termRows = rowsByTerm[term] ?? createInitialRows(INITIAL_ROW_COUNT);
            const termMessage = termMessages[term];
            const isConfirmed = confirmedTerms.includes(term);
            const isLocked =
              lockedInputMethod === "EXCEL" || isConfirmed || isPageBusy || savingTerm === term;
            const isExpanded = Boolean(expandedTerms[term]);

            return (
              <section
                key={term}
                className="rounded-[28px] border border-slate-200 bg-slate-50 p-4 lg:p-6"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-extrabold text-blue-700 shadow-sm">
                      {term}
                    </div>

                    {isConfirmed && (
                      <div className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-700">
                        저장 완료
                      </div>
                    )}

                    <div className="text-xs font-semibold text-slate-500">학기 {index + 1} / 6 · 현재 {termRows.length}행</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleTerm(term)}
                      className={`inline-flex items-center justify-center rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                        isExpanded
                          ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          : "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                      }`}
                    >
                      {isExpanded ? "접기" : isConfirmed ? "성적 보기" : "성적 입력"}
                    </button>

                    {!isConfirmed && lockedInputMethod !== "EXCEL" && (
                      <button
                        type="button"
                        onClick={() => handleAddRow(term)}
                        disabled={savingTerm === term || isPageBusy}
                        className="inline-flex items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-extrabold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        + 행 추가
                      </button>
                    )}

                    {!isConfirmed && isExpanded && (
                      <button
                        type="button"
                        onClick={() => handleSaveTerm(term)}
                        disabled={savingTerm === term || isPageBusy || lockedInputMethod === "EXCEL"}
                        className="inline-flex items-center justify-center rounded-xl bg-[linear-gradient(135deg,#1e3a8a_0%,#2563eb_100%)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {savingTerm === term ? "저장 중..." : "성적 저장"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
                  {isConfirmed
                    ? `${term}는 저장 완료되어 수정할 수 없습니다. 성적 보기 버튼으로 조회만 가능합니다.`
                    : `${term} 성적은 저장 후 수정할 수 없습니다. 성적 보기로 펼친 뒤 입력하고 저장해 주세요.`}
                </div>

                {termMessage && (
                  <div
                    className={`mt-4 rounded-2xl px-4 py-3 text-sm font-semibold ${
                      termMessage.tone === "success"
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    {termMessage.text}
                  </div>
                )}

                {isExpanded && (
                  <div className="mt-5">
                    <div className="lg:hidden">
                      <div className="space-y-3">
                        {termRows.map((row, rowIndex) => {
                          const availableCompletionTypes = getAvailableCompletionTypesBySubjectGroup(
                            row.subjectGroup,
                            completionTypes,
                            subjectCatalog
                          );
                          const availableSubjectNames = getAvailableSubjectNames(row);
                          const subjectNameDatalistId = `${term}-subject-name-mobile-${row.id}`;

                          return (
                            <div key={row.id} className="rounded-2xl border border-slate-200 bg-white px-3 py-3">
                              <div className="mb-3 flex items-center justify-between">
                                <div className="text-xs font-bold text-slate-500">{rowIndex + 1}행</div>

                                {!isLocked && termRows.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRow(term, row.id)}
                                    className="inline-flex h-8 items-center justify-center rounded-lg border border-red-100 bg-red-50 px-2.5 text-xs font-bold text-red-500 transition hover:bg-red-100"
                                  >
                                    삭제
                                  </button>
                                )}
                              </div>

                              <div className="grid gap-2 sm:grid-cols-2">
                                <div className="space-y-1">
                                  <label className="text-[11px] font-bold text-slate-500">교과</label>
                                  <select
                                    disabled={isLocked}
                                    value={row.subjectGroup}
                                    onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                                      handleChange(term, row.id, "subjectGroup", e.currentTarget.value)
                                    }
                                    className={compactInputClassName(isLocked)}
                                  >
                                    <option value="">선택</option>
                                    {subjectGroups.map((group) => (
                                      <option key={group.id} value={group.name}>
                                        {group.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[11px] font-bold text-slate-500">이수구분</label>
                                  <select
                                    disabled={isLocked}
                                    value={row.completionType}
                                    onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                                      handleChange(term, row.id, "completionType", e.currentTarget.value)
                                    }
                                    className={compactInputClassName(isLocked)}
                                  >
                                    <option value="">선택</option>
                                    {availableCompletionTypes.map((typeName) => (
                                      <option key={typeName} value={typeName}>
                                        {typeName}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="space-y-1 sm:col-span-2">
                                  <label className="text-[11px] font-bold text-slate-500">과목명</label>
                                  <input
                                    type="text"
                                    list={subjectNameDatalistId}
                                    disabled={isLocked}
                                    value={row.subjectName}
                                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                      handleChange(term, row.id, "subjectName", e.currentTarget.value)
                                    }
                                    placeholder={availableSubjectNames.length > 0 ? "선택/직접입력" : "직접 입력"}
                                    className={compactInputClassName(isLocked)}
                                  />
                                  <datalist id={subjectNameDatalistId}>
                                    {availableSubjectNames.map((subjectName) => (
                                      <option key={subjectName} value={subjectName} />
                                    ))}
                                  </datalist>
                                </div>

                                {[
                                  { key: "credits", label: "학점", min: 1, max: 10, step: 0.1, placeholder: "3" },
                                  { key: "rawScore", label: "원점수", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "averageScore", label: "과목평균", step: 0.1, placeholder: "선택" },
                                ].map((field) => (
                                  <div key={field.key} className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-500">{field.label}</label>
                                    <input
                                      type="number"
                                      disabled={isLocked}
                                      value={row[field.key as EditableGradeField]}
                                      onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                        handleChange(term, row.id, field.key as EditableGradeField, e.currentTarget.value)
                                      }
                                      placeholder={field.placeholder}
                                      min={field.min}
                                      max={field.max}
                                      step={field.step}
                                      className={compactInputClassName(isLocked)}
                                    />
                                  </div>
                                ))}

                                <div className="space-y-1">
                                  <label className="text-[11px] font-bold text-slate-500">성취도</label>
                                  <select
                                    disabled={isLocked}
                                    value={row.achievement}
                                    onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                                      handleChange(term, row.id, "achievement", e.currentTarget.value)
                                    }
                                    className={compactInputClassName(isLocked)}
                                  >
                                    <option value="">선택</option>
                                    {ACHIEVEMENTS.map((achievement) => (
                                      <option key={achievement} value={achievement}>
                                        {achievement}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                {[
                                  { key: "achievementARatio", label: "A비율", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "achievementBRatio", label: "B비율", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "achievementCRatio", label: "C비율", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "achievementDRatio", label: "D비율", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "achievementERatio", label: "E비율", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "grade", label: "석차등급", min: 1, max: 9, step: 0.1, placeholder: "선택" },
                                  { key: "enrolledStudentCount", label: "수강자수", min: 0, step: 1, placeholder: "선택" },
                                ].map((field) => (
                                  <div key={field.key} className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-500">{field.label}</label>
                                    <input
                                      type="number"
                                      disabled={isLocked}
                                      value={row[field.key as EditableGradeField]}
                                      onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                        handleChange(term, row.id, field.key as EditableGradeField, e.currentTarget.value)
                                      }
                                      placeholder={field.placeholder}
                                      min={field.min}
                                      max={field.max}
                                      step={field.step}
                                      className={compactInputClassName(isLocked)}
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="hidden lg:block">
                      <table className="w-full table-fixed border-collapse border border-slate-300 bg-white text-sm">
                        <colgroup>
                          <col style={{ width: "3%" }} />
                          <col style={{ width: "9%" }} />
                          <col style={{ width: "9%" }} />
                          <col style={{ width: "8.5%" }} />
                          <col style={{ width: "4%" }} />
                          <col style={{ width: "5%" }} />
                          <col style={{ width: "5.5%" }} />
                          <col style={{ width: "5%" }} />
                          <col style={{ width: "6.5%" }} />
                          <col style={{ width: "6.5%" }} />
                          <col style={{ width: "6.5%" }} />
                          <col style={{ width: "6.5%" }} />
                          <col style={{ width: "6.5%" }} />
                          <col style={{ width: "6%" }} />
                          <col style={{ width: "6%" }} />
                          <col style={{ width: "5%" }} />
                        </colgroup>
                        <thead>
                          <tr className="bg-slate-50 text-center text-[10px] font-extrabold text-slate-500">
                            <th className="px-1 py-2">행</th>
                            <th className="px-1 py-2">교과</th>
                            <th className="px-1 py-2">이수구분</th>
                            <th className="px-1 py-2">과목명</th>
                            <th className="px-1 py-2">학점</th>
                            <th className="px-1 py-2">원점수</th>
                            <th className="px-1 py-2">과목평균</th>
                            <th className="px-1 py-2">성취도</th>
                            <th className="px-1 py-2">A</th>
                            <th className="px-1 py-2">B</th>
                            <th className="px-1 py-2">C</th>
                            <th className="px-1 py-2">D</th>
                            <th className="px-1 py-2">E</th>
                            <th className="px-1 py-2">석차등급</th>
                            <th className="px-1 py-2">수강자수</th>
                            <th className="px-1 py-2">관리</th>
                          </tr>
                        </thead>
                        <tbody>
                          {termRows.map((row, rowIndex) => {
                            const availableCompletionTypes = getAvailableCompletionTypesBySubjectGroup(
                              row.subjectGroup,
                              completionTypes,
                              subjectCatalog
                            );
                            const availableSubjectNames = getAvailableSubjectNames(row);
                            const subjectNameDatalistId = `${term}-subject-name-desktop-${row.id}`;

                            return (
                              <tr key={row.id} className="border-t border-slate-100 align-top">
                                <td className="px-1 py-1.5 align-top text-[10px] font-bold text-slate-500">{rowIndex + 1}</td>
                                <td className="px-1 py-1.5 align-top">
                                  <select
                                    disabled={isLocked}
                                    value={row.subjectGroup}
                                    onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                                      handleChange(term, row.id, "subjectGroup", e.currentTarget.value)
                                    }
                                    className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] text-slate-800 disabled:bg-slate-50 disabled:text-slate-500"
                                  >
                                    <option value="">선택</option>
                                    {subjectGroups.map((group) => (
                                      <option key={group.id} value={group.name}>
                                        {group.name}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="px-1 py-1.5 align-top">
                                  <select
                                    disabled={isLocked}
                                    value={row.completionType}
                                    onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                                      handleChange(term, row.id, "completionType", e.currentTarget.value)
                                    }
                                    className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] text-slate-800 disabled:bg-slate-50 disabled:text-slate-500"
                                  >
                                    <option value="">선택</option>
                                    {availableCompletionTypes.map((typeName) => (
                                      <option key={typeName} value={typeName}>
                                        {typeName}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="px-1 py-1.5 align-top">
                                  <input
                                    type="text"
                                    list={subjectNameDatalistId}
                                    disabled={isLocked}
                                    value={row.subjectName}
                                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                      handleChange(term, row.id, "subjectName", e.currentTarget.value)
                                    }
                                    placeholder={availableSubjectNames.length > 0 ? "선택/직접입력" : "직접 입력"}
                                    className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] text-slate-800 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500"
                                  />
                                  <datalist id={subjectNameDatalistId}>
                                    {availableSubjectNames.map((subjectName) => (
                                      <option key={subjectName} value={subjectName} />
                                    ))}
                                  </datalist>
                                </td>
                                {[
                                  { key: "credits", min: 1, max: 10, step: 0.1, placeholder: "3" },
                                  { key: "rawScore", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "averageScore", step: 0.1, placeholder: "선택" },
                                ].map((field) => (
                                  <td key={field.key} className="px-1 py-1.5 align-top">
                                    <input
                                      type="number"
                                      disabled={isLocked}
                                      value={row[field.key as EditableGradeField]}
                                      onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                        handleChange(term, row.id, field.key as EditableGradeField, e.currentTarget.value)
                                      }
                                      placeholder={field.placeholder}
                                      min={field.min}
                                      max={field.max}
                                      step={field.step}
                                      className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] text-slate-800 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500"
                                    />
                                  </td>
                                ))}
                                <td className="px-1 py-1.5 align-top">
                                  <select
                                    disabled={isLocked}
                                    value={row.achievement}
                                    onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                                      handleChange(term, row.id, "achievement", e.currentTarget.value)
                                    }
                                    className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] text-slate-800 disabled:bg-slate-50 disabled:text-slate-500"
                                  >
                                    <option value="">선택</option>
                                    {ACHIEVEMENTS.map((achievement) => (
                                      <option key={achievement} value={achievement}>
                                        {achievement}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                {[
                                  { key: "achievementARatio", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "achievementBRatio", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "achievementCRatio", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "achievementDRatio", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "achievementERatio", min: 0, max: 100, step: 0.1, placeholder: "선택" },
                                  { key: "grade", min: 1, max: 9, step: 0.1, placeholder: "선택" },
                                  { key: "enrolledStudentCount", min: 0, step: 1, placeholder: "선택" },
                                ].map((field) => (
                                  <td key={field.key} className="px-1 py-1.5 align-top">
                                    <input
                                      type="number"
                                      disabled={isLocked}
                                      value={row[field.key as EditableGradeField]}
                                      onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                        handleChange(term, row.id, field.key as EditableGradeField, e.currentTarget.value)
                                      }
                                      placeholder={field.placeholder}
                                      min={field.min}
                                      max={field.max}
                                      step={field.step}
                                      className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] text-slate-800 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500"
                                    />
                                  </td>
                                ))}
                                <td className="px-1 py-1.5 align-top">
                                  {!isLocked && termRows.length > 1 ? (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteRow(term, row.id)}
                                      className="inline-flex h-7 items-center justify-center rounded-md border border-red-100 bg-red-50 px-2 text-[10px] font-bold text-red-500 transition hover:bg-red-100"
                                    >
                                      삭제
                                    </button>
                                  ) : null}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </section>
    </div>
  );
}
