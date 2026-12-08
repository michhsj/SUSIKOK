//src\app\admin\university-conversion\active-rules\page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

type RuleStatus = "active" | "inactive" | "draft" | "review_requested";

const PAGE_SIZE = 10;

type RuleListItem = {
  id: string;
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName?: string;
  recruitmentUnit?: string;
  status: RuleStatus;
  createdAtRaw: string;
  updatedAtRaw: string;
  updatedAt: string;
  calculatedFinalScore: number | null;
};

type ActiveRuleApiRow = {
  id?: string;
  ruleId: string;
  ruleGroupKey: string;
  version: number;
  previousRuleId: string | null;
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
  mode: "create" | "edit";
  action: "draft" | "review" | "activate";
  status: "draft" | "review_requested" | "active" | "inactive";
  isActive: boolean;
  linkedTestSetId: string | null;
  linkedTestSetName: string | null;
  linkedTestRowCount: number;
  attendanceIncluded: boolean;
  calculatedFinalScore: number | null;
  createdAt: string;
  updatedAt: string;
  activatedAt: string | null;
};

type ActiveRulesApiResponse = {
  success: boolean;
  message?: string;
  data?: {
    total: number;
    rows: ActiveRuleApiRow[];
  };
  total?: number;
  rows?: ActiveRuleApiRow[];
};

type DeleteRuleApiResponse = {
  success: boolean;
  message?: string;
};

function resolveRuleId(row: { id?: string; ruleId?: string }) {
  return row.id?.trim() || row.ruleId?.trim() || "";
}

function buildEditHref(rule: RuleListItem) {
  const params = new URLSearchParams({
    mode: "edit",
    ruleId: rule.id,
    region: rule.region,
    university: rule.university,
    admissionType: rule.admissionType,
    admissionName: rule.admissionName,
    track: rule.track,
  });

  if (rule.collegeName) {
    params.set("collegeName", rule.collegeName);
  }

  if (rule.recruitmentUnit) {
    params.set("recruitmentUnit", rule.recruitmentUnit);
  }

  return `/admin/university-conversion?${params.toString()}`;
}

function formatDateTime(value: string) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}.${month}.${day}`;
}

function formatTestScore(value: number | null) {
  if (value == null || Number.isNaN(value)) {
    return "-";
  }

  return value.toFixed(2);
}

function mapApiRowToRuleListItem(row: ActiveRuleApiRow): RuleListItem {
  return {
    id: resolveRuleId(row),
    region: row.region,
    university: row.university,
    admissionType: row.admissionType,
    admissionName: row.admissionName,
    track: row.track,
    collegeName: row.collegeName || undefined,
    recruitmentUnit: row.recruitmentUnit || undefined,
    status: row.status,
    createdAtRaw: row.createdAt,
    updatedAtRaw: row.updatedAt,
    updatedAt: formatDateTime(row.updatedAt),
    calculatedFinalScore: row.calculatedFinalScore,
  };
}

function getStatusLabel(status: RuleStatus) {
  if (status === "active") return "활성";
  if (status === "inactive") return "비활성";
  if (status === "review_requested") return "검수요청";
  return "임시저장";
}

function getStatusToneClass(status: RuleStatus) {
  if (status === "active") return "text-emerald-700";
  if (status === "inactive") return "text-slate-600";
  if (status === "review_requested") return "text-amber-700";
  return "text-blue-700";
}

function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-100 px-4 py-5 md:px-6">
      <div className="mx-auto max-w-[1600px] space-y-5">{children}</div>
    </div>
  );
}

function SectionCard({
  title,
  description,
  right,
  children,
}: {
  title: string;
  description?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-[18px] font-semibold tracking-tight text-slate-900">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          ) : null}
        </div>
        {right ? <div>{right}</div> : null}
      </div>
      <div className="px-6 py-5">{children}</div>
    </section>
  );
}

function ActionChip({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: "slate" | "blue" | "emerald" | "amber" | "rose";
}) {
  const toneClass =
    tone === "blue"
      ? "border-blue-200 bg-blue-50 text-blue-700"
      : tone === "emerald"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : tone === "amber"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : tone === "rose"
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${toneClass}`}
    >
      {children}
    </span>
  );
}

function TextField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="h-11 w-full rounded-full border border-slate-200 bg-white px-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
    />
  );
}

function PaginationButton({
  children,
  disabled,
  onClick,
}: {
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
        disabled
          ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}

function SingleLineCell({
  value,
  strong = false,
  className = "",
}: {
  value: string;
  strong?: boolean;
  className?: string;
}) {
  return (
    <div
      title={value}
      className={`min-w-0 truncate whitespace-nowrap text-sm ${
        strong ? "font-semibold text-slate-900" : "text-slate-700"
      } ${className}`}
    >
      {value || "-"}
    </div>
  );
}

export default function ActiveRulesPage() {
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RuleStatus>("all");
  const [rules, setRules] = useState<RuleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [deletingRuleId, setDeletingRuleId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    let mounted = true;

    async function loadActiveRules() {
      setLoading(true);
      setErrorMessage("");

      try {
        const response = await fetch(
          "/api/admin/university-conversion?onlyActive=true",
          {
            method: "GET",
            cache: "no-store",
            headers: {
              "Cache-Control": "no-cache",
              Pragma: "no-cache",
            },
          }
        );

        const json = (await response.json()) as ActiveRulesApiResponse;

        if (!response.ok || !json.success) {
          throw new Error(json.message || "활성 규칙 목록을 불러오지 못했습니다.");
        }

        if (!mounted) return;

        const apiRows = Array.isArray(json.data?.rows)
          ? json.data!.rows
          : Array.isArray(json.rows)
          ? json.rows
          : [];

        const rows = apiRows
          .map(mapApiRowToRuleListItem)
          .filter((row) => row.id.length > 0);

        setRules(rows);
      } catch (error) {
        if (!mounted) return;

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "활성 규칙 목록을 불러오지 못했습니다."
        );
        setRules([]);
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    }

    void loadActiveRules();

    const handleFocus = () => {
      void loadActiveRules();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void loadActiveRules();
      }
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener("pageshow", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mounted = false;
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pageshow", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const filteredRules = useMemo(() => {
    const normalizedKeyword = keyword.trim();

    return [...rules]
      .sort((a, b) => {
        const updatedAtDiff =
          new Date(b.updatedAtRaw).getTime() - new Date(a.updatedAtRaw).getTime();

        if (updatedAtDiff !== 0) {
          return updatedAtDiff;
        }

        return new Date(b.createdAtRaw).getTime() - new Date(a.createdAtRaw).getTime();
      })
      .filter((row) => {
        const matchesKeyword =
          !normalizedKeyword ||
          row.university.includes(normalizedKeyword) ||
          row.admissionType.includes(normalizedKeyword) ||
          row.admissionName.includes(normalizedKeyword) ||
          row.track.includes(normalizedKeyword) ||
          (row.collegeName ?? "").includes(normalizedKeyword) ||
          (row.recruitmentUnit ?? "").includes(normalizedKeyword) ||
          row.id.includes(normalizedKeyword);

        const matchesStatus =
          statusFilter === "all" ? true : row.status === statusFilter;

        return matchesKeyword && matchesStatus;
      });
  }, [keyword, rules, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [keyword, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRules.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safeCurrentPage) {
      setCurrentPage(safeCurrentPage);
    }
  }, [currentPage, safeCurrentPage]);

  const paginatedRules = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * PAGE_SIZE;
    return filteredRules.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredRules, safeCurrentPage]);

  const startItemNumber =
    filteredRules.length === 0 ? 0 : (safeCurrentPage - 1) * PAGE_SIZE + 1;
  const endItemNumber =
    filteredRules.length === 0
      ? 0
      : Math.min(safeCurrentPage * PAGE_SIZE, filteredRules.length);

  const activeCount = rules.filter((row) => row.status === "active").length;
  const inactiveCount = rules.filter((row) => row.status === "inactive").length;

  async function handleDeleteRule(rule: RuleListItem) {
    const confirmed = window.confirm(
      `[${rule.university}] ${rule.admissionName || rule.admissionType} 규칙을 삭제할까요?`
    );

    if (!confirmed) {
      return;
    }

    setDeletingRuleId(rule.id);

    try {
      const response = await fetch(
        `/api/admin/university-conversion?ruleId=${encodeURIComponent(rule.id)}`,
        {
          method: "DELETE",
        }
      );

      const json = (await response.json()) as DeleteRuleApiResponse;

      if (!response.ok || !json.success) {
        throw new Error(json.message || "규칙 삭제에 실패했습니다.");
      }

      setRules((prev) => prev.filter((item) => item.id !== rule.id));
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "규칙 삭제에 실패했습니다."
      );
    } finally {
      setDeletingRuleId(null);
    }
  }

  return (
    <PageShell>
      <header className="rounded-[28px] border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 px-6 py-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <Link href="/admin" className="transition hover:text-slate-700">
              관리자 홈
            </Link>
            <span className="text-slate-300">/</span>
            <Link
              href="/admin/university-conversion"
              className="transition hover:text-slate-700"
            >
              대학별 환산규칙 설정
            </Link>
            <span className="text-slate-300">/</span>
            <span className="font-medium text-slate-700">활성화된 규칙 목록</span>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-[24px] font-bold tracking-tight text-slate-900">
                활성화된 규칙 목록
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                대학명 검색 후 활성 규칙을 확인하고, 각 행의 수정 버튼으로 환산규칙 작성 페이지에 진입합니다.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/university-conversion/active-rules"
                className="inline-flex h-10 items-center rounded-full bg-slate-900 px-4 text-sm font-semibold text-yellow-300 transition hover:bg-slate-800"
              >
                활성 규칙 목록
              </Link>
              <Link
                href="/admin/university-conversion/rules"
                className="inline-flex h-10 items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
              >
                전체 규칙 이력
              </Link>
            </div>
          </div>
        </div>
      </header>

      <SectionCard
        title="검색 및 필터"
        description="저장된 활성 규칙을 불러와 검색 및 수정 진입에 사용합니다."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <ActionChip tone="emerald">활성 {activeCount}건</ActionChip>
            <ActionChip tone="slate">비활성 {inactiveCount}건</ActionChip>
            <ActionChip tone="blue">검색 결과 {filteredRules.length}건</ActionChip>
          </div>
        }
      >
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_140px]">
          <TextField
            value={keyword}
            onChange={setKeyword}
            placeholder="대학명, 전형유형, 전형명, 계열, 단과대학, 모집단위 검색"
          />

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as "all" | RuleStatus)
            }
            className="h-11 rounded-full border border-slate-200 bg-white px-4 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
          >
            <option value="all">전체 상태</option>
            <option value="active">활성만</option>
            <option value="inactive">비활성만</option>
          </select>
        </div>
      </SectionCard>

      <SectionCard
        title="활성 규칙 목록"
        description="규칙 1건을 1줄로 표시하고, 단과대학과 모집단위도 한 줄 안에서 함께 확인할 수 있도록 구성했습니다."
        right={
          !loading && !errorMessage && filteredRules.length > 0 ? (
            <div className="text-sm font-medium text-slate-500">
              {startItemNumber}-{endItemNumber} / 총 {filteredRules.length}건
            </div>
          ) : null
        }
      >
        <div className="space-y-2">
          <div className="grid grid-cols-[76px_minmax(0,2.1fr)_minmax(0,2.4fr)_minmax(0,2fr)_minmax(0,1.5fr)_96px] gap-2 rounded-[18px] border border-slate-200 bg-slate-50 px-3 py-3 text-[13px] font-semibold text-slate-700">
            <div className="whitespace-nowrap">수정</div>
            <div className="truncate whitespace-nowrap">대학 / 지역</div>
            <div className="truncate whitespace-nowrap">전형 정보</div>
            <div className="truncate whitespace-nowrap">단과대학 / 모집단위</div>
            <div className="truncate whitespace-nowrap">상태 / 수정일 / 점수</div>
            <div className="whitespace-nowrap">삭제</div>
          </div>

          {loading ? (
            <div className="rounded-[20px] border border-slate-200 bg-white px-6 py-10 text-center text-sm font-medium text-slate-500">
              활성 규칙 목록을 불러오는 중입니다.
            </div>
          ) : errorMessage ? (
            <div className="rounded-[20px] border border-rose-200 bg-rose-50 px-6 py-10 text-center">
              <div className="text-base font-semibold text-rose-700">
                활성 규칙 목록을 불러오지 못했습니다.
              </div>
              <p className="mt-2 text-sm leading-6 text-rose-600">
                {errorMessage}
              </p>
            </div>
          ) : filteredRules.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
              <div className="text-base font-semibold text-slate-800">
                현재 표시할 활성 규칙이 없습니다.
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                저장된 활성 규칙이 없거나, 현재 검색 조건에 맞는 결과가 없습니다.
              </p>
            </div>
          ) : (
            <>
              {paginatedRules.map((row) => {
                const universityRegionText = `${row.university} · ${row.region || "-"}`;
                const admissionInfoText = `${row.admissionType || "-"} · ${
                  row.admissionName || "-"
                } · ${row.track || "-"}`;
                const collegeRecruitmentText = `${row.collegeName || "-"} · ${
                  row.recruitmentUnit || "-"
                }`;
                const statusSummaryText = `${getStatusLabel(row.status)} · ${
                  row.updatedAt || "-"
                } · ${formatTestScore(row.calculatedFinalScore)}`;

                return (
                  <div
                    key={row.id}
                    className="grid grid-cols-[76px_minmax(0,2.1fr)_minmax(0,2.4fr)_minmax(0,2fr)_minmax(0,1.5fr)_96px] items-center gap-2 rounded-[18px] border border-slate-200 bg-white px-3 py-3 text-[13px]"
                  >
                    <div className="min-w-0">
                      <Link
                        href={buildEditHref(row)}
                        className="inline-flex h-8 items-center justify-center rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                      >
                        수정
                      </Link>
                    </div>

                    <SingleLineCell value={universityRegionText} strong />

                    <SingleLineCell value={admissionInfoText} />

                    <SingleLineCell value={collegeRecruitmentText} />

                    <div
                      title={statusSummaryText}
                      className="min-w-0 truncate whitespace-nowrap text-sm text-slate-700"
                    >
                      <span
                        className={`font-semibold ${getStatusToneClass(row.status)}`}
                      >
                        {getStatusLabel(row.status)}
                      </span>
                      <span className="text-slate-300"> · </span>
                      <span>{row.updatedAt || "-"}</span>
                      <span className="text-slate-300"> · </span>
                      <span className="font-semibold text-slate-900">
                        {formatTestScore(row.calculatedFinalScore)}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(row)}
                        disabled={deletingRuleId === row.id}
                        className="inline-flex h-8 items-center justify-center rounded-full border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 transition hover:border-rose-400 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {deletingRuleId === row.id ? "삭제중" : "삭제"}
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-5 md:flex-row md:items-center md:justify-between">
                <div className="text-sm text-slate-500">
                  페이지 {safeCurrentPage} / {totalPages}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <PaginationButton
                    disabled={safeCurrentPage === 1}
                    onClick={() => setCurrentPage(1)}
                  >
                    처음
                  </PaginationButton>
                  <PaginationButton
                    disabled={safeCurrentPage === 1}
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  >
                    이전
                  </PaginationButton>
                  <PaginationButton
                    disabled={safeCurrentPage === totalPages}
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                    }
                  >
                    다음
                  </PaginationButton>
                  <PaginationButton
                    disabled={safeCurrentPage === totalPages}
                    onClick={() => setCurrentPage(totalPages)}
                  >
                    마지막
                  </PaginationButton>
                </div>
              </div>
            </>
          )}
        </div>
      </SectionCard>
    </PageShell>
  );
}
