"use client";

import { useEffect, useMemo, useState } from "react";

type ScoreTableTargetValues = {
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
};

type ScoreTableUploadSectionProps = {
  ruleId?: string | null;
  targetValues: ScoreTableTargetValues;
  disabled?: boolean;
  defaultTableCode?: string;
  defaultTableName?: string;
  defaultDescription?: string;
  onUploaded?: (result: {
    ruleId: string;
    scoreTableId: string;
    bindingId: string;
    importedRowCount: number;
    targetValues: ScoreTableTargetValues;
  }) => void;
};

type UploadResponse = {
  success: boolean;
  message: string;
  data?: {
    ruleId: string;
    scoreTableId: string;
    bindingId: string;
    importedRowCount: number;
    targetValues: ScoreTableTargetValues;
  };
  fieldErrors?: Record<string, string>;
};

const DEFAULT_TABLE_NAME = "반영과목 평균 환산점수 기준득점표";

function normalizeText(value: string | null | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function buildDefaultTableCode(targetValues: ScoreTableTargetValues) {
  const tokens = [
    targetValues.region,
    targetValues.university,
    targetValues.admissionType,
    targetValues.admissionName,
    targetValues.track,
    targetValues.collegeName,
    targetValues.recruitmentUnit,
  ]
    .map((value) => normalizeText(value))
    .filter(Boolean)
    .join("-")
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9가-힣-_]/g, "")
    .slice(0, 120);

  return tokens ? `${tokens}-score-table` : "university-conversion-score-table";
}

function stringifyFieldErrors(fieldErrors?: Record<string, string>) {
  if (!fieldErrors) return "";
  return Object.values(fieldErrors)
    .map((value) => normalizeText(value))
    .filter(Boolean)
    .join("\n");
}

export default function ScoreTableUploadSection({
  ruleId,
  targetValues,
  disabled = false,
  defaultTableCode,
  defaultTableName = DEFAULT_TABLE_NAME,
  defaultDescription = "엑셀 업로드 점수표를 현재 환산 규칙 대상 모집단위에 연결합니다.",
  onUploaded,
}: ScoreTableUploadSectionProps) {
  const initialTableCode = useMemo(() => {
    return normalizeText(defaultTableCode) || buildDefaultTableCode(targetValues);
  }, [defaultTableCode, targetValues]);
  const normalizedRuleId = normalizeText(ruleId ?? "");
  const canBindToRule = Boolean(normalizedRuleId);

  const [file, setFile] = useState<File | null>(null);
  const [tableCode, setTableCode] = useState(initialTableCode);
  const [tableName, setTableName] = useState(defaultTableName);
  const [description, setDescription] = useState(defaultDescription);
  const [baseColumn, setBaseColumn] = useState<
    "SCORE_1000" | "SCORE_700" | "SCORE_400" | "SCORE_200" | "SCORE_150"
  >("SCORE_1000");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [errorText, setErrorText] = useState("");

  useEffect(() => {
    setTableCode(normalizeText(defaultTableCode) || buildDefaultTableCode(targetValues));
  }, [defaultTableCode, targetValues]);

  const targetSummary = useMemo(() => {
    return [
      targetValues.region,
      targetValues.university,
      targetValues.admissionType,
      targetValues.admissionName,
      targetValues.track,
      targetValues.collegeName,
      targetValues.recruitmentUnit,
    ]
      .map((value) => normalizeText(value))
      .filter(Boolean)
      .join(" / ");
  }, [targetValues]);

  async function handleUpload() {
    if (disabled || loading) {
      return;
    }

    if (!canBindToRule) {
      setErrorText("먼저 현재 환산 규칙을 저장한 뒤 점수표를 업로드해 주세요.");
      setMessage("");
      return;
    }

    if (!file) {
      setErrorText("업로드할 엑셀 파일을 선택해 주세요.");
      setMessage("");
      return;
    }

    const nextTableCode = normalizeText(tableCode);
    const nextTableName = normalizeText(tableName);

    if (!nextTableCode) {
      setErrorText("점수표 코드를 입력해 주세요.");
      setMessage("");
      return;
    }

    if (!nextTableName) {
      setErrorText("점수표 이름을 입력해 주세요.");
      setMessage("");
      return;
    }

    const metadata = {
      table: {
        code: nextTableCode,
        name: nextTableName,
        description: normalizeText(description),
        sourceType: "excel" as const,
      },
      binding: {
        ruleId: normalizedRuleId || undefined,
        applyMode: "INTEGRATED_AVERAGE_TO_BASE_SCORE" as const,
        sourceMetric: "INTEGRATED_AVERAGE_SCORE" as const,
        baseColumn,
      },
      targetValues: {
        region: normalizeText(targetValues.region),
        university: normalizeText(targetValues.university),
        admissionType: normalizeText(targetValues.admissionType),
        admissionName: normalizeText(targetValues.admissionName),
        track: normalizeText(targetValues.track),
        collegeName: normalizeText(targetValues.collegeName),
        recruitmentUnit: normalizeText(targetValues.recruitmentUnit),
      },
      excelParseOptions: {
        sheetName: "score_table",
        headerRowIndex: 1,
        dataStartRowIndex: 2,
      },
    };

    const formData = new FormData();
    formData.append("file", file);
    formData.append("metadata", JSON.stringify(metadata));

    setLoading(true);
    setMessage("");
    setErrorText("");

    try {
      const response = await fetch(
        "/api/admin/university-conversion/score-tables/import",
        {
          method: "POST",
          body: formData,
        }
      );

      const json = (await response.json()) as UploadResponse;

      if (!response.ok || !json.success || !json.data) {
        setErrorText(
          stringifyFieldErrors(json.fieldErrors) ||
            normalizeText(json.message) ||
            "점수표 업로드에 실패했습니다."
        );
        setMessage("");
        return;
      }

      setMessage(
        `${json.data.importedRowCount}개 행을 업로드했고 현재 규칙 대상에 연결했습니다.`
      );
      setErrorText("");
      onUploaded?.(json.data);
    } catch (error) {
      setErrorText(
        error instanceof Error
          ? error.message
          : "점수표 업로드 중 네트워크 오류가 발생했습니다."
      );
      setMessage("");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-1">
        <h3 className="text-base font-semibold text-slate-900">점수표 업로드</h3>
        <p className="text-sm text-slate-600">
          엑셀 점수표를 업로드해서 현재 환산 규칙 대상 모집단위에만 연결합니다.
        </p>
        <p className="text-xs text-slate-500">
          적용 대상: {targetSummary || "대상 모집단위 정보 없음"}
        </p>
        {!canBindToRule ? (
          <p className="text-xs font-medium text-amber-600">
            먼저 현재 환산 규칙을 저장해야 점수표를 연결할 수 있습니다.
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm text-slate-700">
          <span className="font-medium">점수표 코드</span>
          <input
            value={tableCode}
            onChange={(event) => setTableCode(event.target.value)}
            disabled={disabled || loading || !canBindToRule}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-slate-500"
            placeholder="예: student-record-table-4-2027"
          />
        </label>

        <label className="flex flex-col gap-2 text-sm text-slate-700">
          <span className="font-medium">점수표 이름</span>
          <input
            value={tableName}
            onChange={(event) => setTableName(event.target.value)}
            disabled={disabled || loading || !canBindToRule}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-slate-500"
            placeholder="예: 반영과목 평균 환산점수 기준득점표"
          />
        </label>

        <label className="flex flex-col gap-2 text-sm text-slate-700 md:col-span-2">
          <span className="font-medium">설명</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={disabled || loading || !canBindToRule}
            rows={3}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-slate-500"
            placeholder="점수표 설명"
          />
        </label>

        <label className="flex flex-col gap-2 text-sm text-slate-700">
          <span className="font-medium">최종 환산 점수 열</span>
          <select
            value={baseColumn}
            onChange={(event) =>
              setBaseColumn(
                event.target.value as
                  | "SCORE_1000"
                  | "SCORE_700"
                  | "SCORE_400"
                  | "SCORE_200"
                  | "SCORE_150"
              )
            }
            disabled={disabled || loading || !canBindToRule}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-slate-500"
          >
            <option value="SCORE_1000">1000점</option>
            <option value="SCORE_700">700점</option>
            <option value="SCORE_400">400점</option>
            <option value="SCORE_200">200점</option>
            <option value="SCORE_150">150점</option>
          </select>
        </label>

        <label className="flex flex-col gap-2 text-sm text-slate-700">
          <span className="font-medium">엑셀 파일</span>
          <input
            type="file"
            accept=".xlsx,.xls"
            disabled={disabled || loading || !canBindToRule}
            onChange={(event) => {
              const nextFile = event.target.files?.[0] ?? null;
              setFile(nextFile);
            }}
            className="block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm"
          />
          <span className="text-xs text-slate-500">
            score_table 시트와 표 헤더(minScore, maxScore, finalGrade, score1000 ...)
            를 유지해야 합니다.
          </span>
        </label>
      </div>

      {errorText ? (
        <div className="mt-4 whitespace-pre-line rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {errorText}
        </div>
      ) : null}

      {message ? (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {message}
        </div>
      ) : null}

      <div className="mt-5 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={handleUpload}
          disabled={disabled || loading || !canBindToRule}
          className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {loading ? "업로드 중..." : "점수표 업로드 및 연결"}
        </button>
      </div>
    </section>
  );
}

/**
 * 사용 예시
 *
 * import ScoreTableUploadSection from "@/app/admin/university-conversion/_components/ScoreTableUploadSection";
 *
 * <ScoreTableUploadSection
 *   ruleId={editingRuleId}
 *   targetValues={targetValues}
 *   onUploaded={(result) => {
 *     console.log(result);
 *   }}
 * />
 */
