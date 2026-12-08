"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type HakjongFitDomainSummary = {
  domain: string;
  rawScore: number;
  convertedScore: number;
  rawMaxScore: number;
  convertedMaxScore: number;
};

type HakjongFitSummaryPayload =
  | {
      success: true;
      hasResult: true;
      submissionId: string;
      version?: string;
      totalQuestionCount: number;
      completedQuestionCount: number;
      completedAt?: string | null;
      resultSummary: {
        domains: HakjongFitDomainSummary[];
      };
    }
  | {
      success: true;
      hasResult: false;
    }
  | {
      success: false;
      message?: string;
    };

function formatScore(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "-";
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}

export default function StrategyHakjongFitSection() {
  const [domains, setDomains] = useState<HakjongFitDomainSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    void fetch("/api/student/hakjong-fit/summary", {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = (await response
          .json()
          .catch(() => null)) as HakjongFitSummaryPayload | null;

        if (!response.ok) {
          const message =
            payload &&
            typeof payload === "object" &&
            "message" in payload &&
            typeof payload.message === "string"
              ? payload.message
              : "학종 검사 결과를 불러오지 못했습니다.";

          throw new Error(message);
        }

        if (
          payload &&
          typeof payload === "object" &&
          payload.success === true &&
          "hasResult" in payload &&
          payload.hasResult &&
          payload.resultSummary
        ) {
          return payload.resultSummary.domains ?? [];
        }

        return [];
      })
      .then((nextDomains) => {
        if (!active) return;
        setDomains(nextDomains);
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "학종 검사 결과를 불러오지 못했습니다.",
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const hasData = domains.length > 0;

  return (
    <article className="strategy-print-flat rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold tracking-tight text-slate-900">
            영역별 검사 결과
          </h3>
          <p className="mt-1 text-[12px] text-slate-500">
            최종 완료된 검사 기준으로 영역별 환산 점수를 보여줍니다.
          </p>
        </div>

        <Link
          href="/student/hakjong-fit"
          className="strategy-print-hide inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-[12px] font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          결과 보기
        </Link>
      </div>

      <div className="mt-5">
        {isLoading ? (
          <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-sm font-semibold text-slate-500">
            학종 검사 결과를 불러오는 중입니다...
          </div>
        ) : loadError ? (
          <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-rose-300 bg-rose-50 px-4 text-center text-sm font-semibold text-rose-700">
            {loadError}
          </div>
        ) : hasData ? (
          <div className="flex h-52 gap-3 sm:h-55">
            <div className="flex h-full w-8 shrink-0 flex-col justify-between pb-4 text-[11px] font-semibold text-slate-400">
              {[100, 80, 60, 40, 20, 0].map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>

            <div className="relative min-w-0 flex-1">
              {[0, 20, 40, 60, 80, 100].map((line) => (
                <div
                  key={line}
                  className="absolute inset-x-0 border-t border-slate-200"
                  style={{ top: `${100 - line}%` }}
                />
              ))}

              <div className="relative flex h-full items-end justify-between gap-2 px-1 sm:gap-4 sm:px-2">
                {domains.map((item) => {
                  const barHeight = Math.min(
                    100,
                    Math.max(
                      0,
                      (item.convertedScore / item.convertedMaxScore) * 100,
                    ),
                  );

                  return (
                    <div
                      key={item.domain}
                      className="flex flex-1 flex-col items-center justify-end"
                    >
                      <div className="mb-2 text-[11px] font-extrabold text-blue-700">
                        {formatScore(item.convertedScore)}
                      </div>

                      <div className="relative flex h-37.5 w-full max-w-18 items-end overflow-hidden rounded-t-[18px] bg-slate-100 shadow-inner sm:h-40 sm:max-w-21">
                        <div
                          className="w-full rounded-t-[18px] bg-[linear-gradient(180deg,#bfdbfe_0%,#60a5fa_28%,#2563eb_62%,#1d4ed8_100%)] transition-all duration-500"
                          style={{ height: `${barHeight}%` }}
                        />
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-white/20" />
                      </div>

                      <div className="mt-3 text-center">
                        <p className="break-keep text-[12px] font-extrabold text-slate-700">
                          {item.domain}
                        </p>
                        <p className="mt-1 text-[11px] font-semibold text-slate-400">
                          {formatScore(item.convertedScore)} /{" "}
                          {formatScore(item.convertedMaxScore)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-52 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 text-center">
            <p className="text-sm font-bold text-slate-800">
              아직 완료된 학종 적합성 검사 결과가 없습니다.
            </p>
            <p className="text-[12px] text-slate-600">
              검사를 끝까지 완료하면 영역별 결과 그래프가 여기에 표시됩니다.
            </p>
            <Link
              href="/student/hakjong-fit"
              className="strategy-print-hide mt-1 inline-flex h-9 items-center justify-center rounded-lg bg-blue-600 px-4 text-[12px] font-bold text-white transition hover:bg-blue-700"
            >
              검사 페이지로 이동
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
