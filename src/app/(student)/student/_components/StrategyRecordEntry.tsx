"use client";

import { useEffect, useState, type ChangeEvent } from "react";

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
export default function StrategyRecordEntry() {
  const [rowsByTerm, setRowsByTerm] = useState<TermRowsState>(() => createInitialTermRowsMap());
  const [nextIdByTerm, setNextIdByTerm] = useState<TermNextIdState>(() => createInitialNextIdMap());
  const [, setTermMessages] = useState<TermMessageState>(() => createInitialTermMessageMap());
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
    setTermMessage(term, null);
  }

  function handleDeleteRow(term: string, id: number) {
    const totalRows = ACADEMIC_TERMS.reduce(
      (sum, currentTerm) => sum + (rowsByTerm[currentTerm]?.length ?? 0),
      0,
    );

    if (
      lockedInputMethod === "EXCEL" ||
      confirmedTerms.includes(term) ||
      savingTerm === term ||
      isPageBusy ||
      totalRows <= 1
    ) {
      return;
    }

    setRowsByTerm((prev) => ({
      ...prev,
      [term]: (prev[term] ?? []).filter((row) => row.id !== id),
    }));
    setTermMessage(term, null);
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

  async function saveTermRows(term: string): Promise<boolean> {
    if (lockedInputMethod === "EXCEL" || confirmedTerms.includes(term) || isPageBusy) {
      return false;
    }

    const termRows = rowsByTerm[term] ?? [];
    const filledRows = termRows.filter(isFilledRow);
    const validationMessage = validateRows(term, filledRows);

    if (validationMessage) {
      setTermMessage(term, {
        tone: "error",
        text: validationMessage,
      });
      return false;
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
      setTermMessage(term, {
        tone: "success",
        text: `${term} 성적이 저장되었습니다. 저장 후에는 수정할 수 없습니다.`,
      });
      setGlobalMessage({
        tone: "success",
        text: `${term} 성적이 저장되었습니다. 성적 보기 버튼으로 조회할 수 있습니다.`,
      });
      return true;
    } catch (error) {
      setTermMessage(term, {
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : `${term} 성적 저장 중 오류가 발생했습니다.`,
      });
      return false;
    } finally {
      setSavingTerm(null);
    }
  }

  async function handleSaveAll() {
    const targetTerms = ACADEMIC_TERMS.filter(
      (term) =>
        !confirmedTerms.includes(term) &&
        (rowsByTerm[term] ?? []).some(isFilledRow),
    );

    if (targetTerms.length === 0) {
      setGlobalMessage({
        tone: "error",
        text: "저장할 성적이 없습니다. 과목명과 학점을 입력한 뒤 저장해 주세요.",
      });
      return;
    }

    setGlobalMessage(null);

    for (const term of targetTerms) {
      const saved = await saveTermRows(term);
      if (!saved) return;
    }
  }

  const filledCountByTerm = ACADEMIC_TERMS.map((term) => ({
    term,
    count: (rowsByTerm[term] ?? []).filter(isFilledRow).length,
    confirmed: confirmedTerms.includes(term),
  }));

  const cellInputClass =
    "w-full rounded-md border border-slate-200 bg-white px-1 py-1 text-[10px] text-slate-800 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500";

  const renderRow = (term: string, row: GradeRow, rowIndex: number) => {
    const isRowLocked =
      lockedInputMethod === "EXCEL" ||
      confirmedTerms.includes(term) ||
      savingTerm === term ||
      isPageBusy;
    const availableCompletionTypes = getAvailableCompletionTypesBySubjectGroup(
      row.subjectGroup,
      completionTypes,
      subjectCatalog,
    );
    const availableSubjectNames = getAvailableSubjectNames(row);
    const subjectNameDatalistId = `${term}-subject-name-${row.id}`;

    return (
      <tr key={`${term}-${row.id}`} className="border-t border-slate-100 align-top">
        <td className="border border-slate-100 px-0.5 py-1 text-center align-middle text-[10px] font-bold text-slate-500">
          {rowIndex + 1}
        </td>
        <td className="border border-slate-100 px-0.5 py-1">
          <select
            disabled={isRowLocked}
            value={row.subjectGroup}
            onChange={(event: ChangeEvent<HTMLSelectElement>) =>
              handleChange(term, row.id, "subjectGroup", event.currentTarget.value)
            }
            className={cellInputClass}
          >
            <option value="">선택</option>
            {subjectGroups.map((group) => (
              <option key={group.id} value={group.name}>
                {group.name}
              </option>
            ))}
          </select>
        </td>
        <td className="border border-slate-100 px-0.5 py-1">
          <select
            disabled={isRowLocked}
            value={row.completionType}
            onChange={(event: ChangeEvent<HTMLSelectElement>) =>
              handleChange(term, row.id, "completionType", event.currentTarget.value)
            }
            className={cellInputClass}
          >
            <option value="">선택</option>
            {availableCompletionTypes.map((typeName) => (
              <option key={typeName} value={typeName}>
                {typeName}
              </option>
            ))}
          </select>
        </td>
        <td className="border border-slate-100 px-0.5 py-1">
          <input
            type="text"
            list={subjectNameDatalistId}
            disabled={isRowLocked}
            value={row.subjectName}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              handleChange(term, row.id, "subjectName", event.currentTarget.value)
            }
            placeholder={availableSubjectNames.length > 0 ? "선택/직접" : "직접 입력"}
            className={cellInputClass}
          />
          <datalist id={subjectNameDatalistId}>
            {availableSubjectNames.map((subjectName) => (
              <option key={subjectName} value={subjectName} />
            ))}
          </datalist>
        </td>
        {[
          { key: "credits", min: 1, max: 10, step: 0.1, placeholder: "3" },
          { key: "rawScore", min: 0, max: 100, step: 0.1, placeholder: "-" },
          { key: "averageScore", step: 0.1, placeholder: "-" },
        ].map((field) => (
          <td key={field.key} className="border border-slate-100 px-0.5 py-1">
            <input
              type="number"
              disabled={isRowLocked}
              value={row[field.key as EditableGradeField]}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                handleChange(term, row.id, field.key as EditableGradeField, event.currentTarget.value)
              }
              placeholder={field.placeholder}
              min={field.min}
              max={field.max}
              step={field.step}
              className={cellInputClass}
            />
          </td>
        ))}
        <td className="border border-slate-100 px-0.5 py-1">
          <select
            disabled={isRowLocked}
            value={row.achievement}
            onChange={(event: ChangeEvent<HTMLSelectElement>) =>
              handleChange(term, row.id, "achievement", event.currentTarget.value)
            }
            className={cellInputClass}
          >
            <option value="">-</option>
            {ACHIEVEMENTS.map((achievement) => (
              <option key={achievement} value={achievement}>
                {achievement}
              </option>
            ))}
          </select>
        </td>
        {[
          { key: "achievementARatio", min: 0, max: 100, step: 0.1, placeholder: "-" },
          { key: "achievementBRatio", min: 0, max: 100, step: 0.1, placeholder: "-" },
          { key: "achievementCRatio", min: 0, max: 100, step: 0.1, placeholder: "-" },
          { key: "achievementDRatio", min: 0, max: 100, step: 0.1, placeholder: "-" },
          { key: "achievementERatio", min: 0, max: 100, step: 0.1, placeholder: "-" },
          { key: "grade", min: 1, max: 9, step: 0.1, placeholder: "-" },
          { key: "enrolledStudentCount", min: 0, step: 1, placeholder: "-" },
        ].map((field) => (
          <td key={field.key} className="border border-slate-100 px-0.5 py-1">
            <input
              type="number"
              disabled={isRowLocked}
              value={row[field.key as EditableGradeField]}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                handleChange(term, row.id, field.key as EditableGradeField, event.currentTarget.value)
              }
              placeholder={field.placeholder}
              min={field.min}
              max={field.max}
              step={field.step}
              className={cellInputClass}
            />
          </td>
        ))}
        <td className="border border-slate-100 px-0.5 py-1 text-center align-middle">
          {!isRowLocked ? (
            <button
              type="button"
              onClick={() => handleDeleteRow(term, row.id)}
              className="inline-flex h-6 items-center justify-center rounded border border-red-100 bg-red-50 px-1 text-[9px] font-bold text-red-500 transition hover:bg-red-100"
            >
              삭제
            </button>
          ) : null}
        </td>
      </tr>
    );
  };

  const renderTermBlock = (term: string) => {
    const termRows = rowsByTerm[term] ?? [];
    const isConfirmed = confirmedTerms.includes(term);
    const isTermLocked =
      lockedInputMethod === "EXCEL" || isConfirmed || savingTerm === term || isPageBusy;

    return (
      <div key={term} className="rounded-xl border border-slate-200 bg-white p-2">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-extrabold text-blue-700">
              {term}
            </span>
            {isConfirmed ? (
              <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                저장 완료
              </span>
            ) : (
              <span className="text-[10px] font-semibold text-slate-400">{termRows.length}행</span>
            )}
          </div>

          {!isTermLocked ? (
            <button
              type="button"
              onClick={() => handleAddRow(term)}
              className="inline-flex h-6 items-center justify-center rounded-md border border-blue-200 bg-blue-50 px-1.5 text-[10px] font-extrabold text-blue-700 transition hover:bg-blue-100"
            >
              + 행
            </button>
          ) : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full table-fixed border-collapse border border-slate-300 bg-white text-sm">
            <colgroup>
              <col style={{ width: "3%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "13%" }} />
              <col style={{ width: "4%" }} />
              <col style={{ width: "5%" }} />
              <col style={{ width: "5%" }} />
              <col style={{ width: "5%" }} />
              <col style={{ width: "4%" }} />
              <col style={{ width: "4%" }} />
              <col style={{ width: "4%" }} />
              <col style={{ width: "4%" }} />
              <col style={{ width: "4%" }} />
              <col style={{ width: "6%" }} />
              <col style={{ width: "5.5%" }} />
              <col style={{ width: "5.5%" }} />
            </colgroup>
            <thead>
              <tr className="bg-slate-50 text-center text-[9px] font-extrabold text-slate-500">
                <th className="border border-slate-200 px-0.5 py-1.5">행</th>
                <th className="border border-slate-200 px-0.5 py-1.5">교과</th>
                <th className="border border-slate-200 px-0.5 py-1.5">이수</th>
                <th className="border border-slate-200 px-0.5 py-1.5">과목명</th>
                <th className="border border-slate-200 px-0.5 py-1.5">학점</th>
                <th className="border border-slate-200 px-0.5 py-1.5">원점수</th>
                <th className="border border-slate-200 px-0.5 py-1.5">평균</th>
                <th className="border border-slate-200 px-0.5 py-1.5">성취</th>
                <th className="border border-slate-200 px-0.5 py-1.5">A</th>
                <th className="border border-slate-200 px-0.5 py-1.5">B</th>
                <th className="border border-slate-200 px-0.5 py-1.5">C</th>
                <th className="border border-slate-200 px-0.5 py-1.5">D</th>
                <th className="border border-slate-200 px-0.5 py-1.5">E</th>
                <th className="border border-slate-200 px-0.5 py-1.5">석차</th>
                <th className="border border-slate-200 px-0.5 py-1.5">수강</th>
                <th className="border border-slate-200 px-0.5 py-1.5">관리</th>
              </tr>
            </thead>
            <tbody>
              {termRows.map((row, rowIndex) => renderRow(term, row, rowIndex))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {globalMessage && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
            globalMessage.tone === "success"
              ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {globalMessage.text}
        </div>
      )}

      {lockedInputMethod === "EXCEL" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          엑셀 업로드로 입력된 성적입니다. 직접 입력으로 수정할 수 없습니다.
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-3 lg:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {filledCountByTerm.map((item) => (
              <span
                key={item.term}
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  item.confirmed
                    ? "bg-emerald-100 text-emerald-700"
                    : item.count > 0
                      ? "bg-blue-50 text-blue-700"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                {item.term} {item.confirmed ? "완료" : item.count > 0 ? `${item.count}건` : "-"}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              void handleSaveAll();
            }}
            disabled={lockedInputMethod === "EXCEL" || savingTerm !== null || isPageBusy}
            className="inline-flex items-center justify-center rounded-xl bg-[linear-gradient(135deg,#1e3a8a_0%,#2563eb_100%)] px-3 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {savingTerm ? savingTerm + " 저장 중..." : "전체 저장"}
          </button>
        </div>

        {isLoadingSavedRows && (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
            저장된 내신 성적을 불러오는 중입니다.
          </div>
        )}

        <div className="mt-3 grid gap-3 xl:grid-cols-2">
          {ACADEMIC_TERMS.map((term) => renderTermBlock(term))}
        </div>
      </section>
    </div>
  );
}
