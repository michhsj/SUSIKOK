"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

// 실제 결제 API 주소로 교체하세요. (결제 요청을 생성하는 엔드포인트)
const CHECKOUT_ENDPOINT = "/api/student/payment/checkout";

const FEATURES = [
  {
    title: "내성적",
    desc: "후속 반영되는 대학별 환산 점수를 확인할 수 있습니다.",
    tone: "bg-sky-50 text-sky-700",
    descTone: "text-sky-900/70",
  },
  {
    title: "지원가능성",
    desc: "도전 · 상향 · 안정 · 적정 · 하향 기준으로 보여집니다.",
    tone: "bg-rose-50 text-rose-700",
    descTone: "text-rose-900/70",
  },
  {
    title: "저장",
    desc: "선택한 모집단위를 내 입시 전략에 저장할 수 있습니다.",
    tone: "bg-emerald-50 text-emerald-700",
    descTone: "text-emerald-900/70",
  },
];

const SPECS = [
  { label: "서비스 기간", value: "30일" },
  { label: "이용 범위", value: "내성적 / 지원가능성 / 저장" },
  { label: "활성 조건", value: "결제 완료 후 즉시 반영" },
];

export default function StrategyPaymentModal({
  isPaidMember,
}: {
  isPaidMember: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [dismissed, setDismissed] = useState(false);

  // 유료 클릭으로 진입(pay=1)했거나 아직 결제 전이면 엽니다.
  // effect에서 setState를 호출하지 않고 렌더 중에 값을 계산합니다.
  const payRequested = searchParams.get("pay") === "1";
  const open = !dismissed && (payRequested || !isPaidMember);

  function close() {
    setDismissed(true);
    // 주소에 남은 pay=1 을 제거해 새로고침 시 다시 열리지 않게 합니다.
    if (payRequested) {
      router.replace("/student/strategy");
    }
  }

  // "일반 입결 검색으로 이동" — 모달을 닫고 입결 검색 페이지로 이동합니다.
  function goToAdmissions() {
    setDismissed(true);
    router.push("/student/admissions");
  }

  // 모달이 열려 있는 동안 배경 스크롤을 막습니다.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // ESC 로 닫기
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // close 는 매 렌더 새로 생성되지만 ESC 처리에는 최신 값이 필요하므로 함께 구독합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function handleCheckout() {
    try {
      setSubmitting(true);
      setErrorMessage("");

      const res = await fetch(CHECKOUT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });

      const contentType = res.headers.get("content-type") ?? "";
      if (!contentType.includes("application/json")) {
        throw new Error(
          "결제 API를 찾을 수 없습니다. CHECKOUT_ENDPOINT 설정을 확인해 주세요.",
        );
      }

      const data = (await res.json()) as {
        success?: boolean;
        checkoutUrl?: string;
        message?: string;
      };

      if (!res.ok || !data.success) {
        throw new Error(data.message ?? "결제 요청을 시작하지 못했습니다.");
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "결제 중 오류가 발생했습니다.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={close}
    >
      <div
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="grid gap-6 p-6 lg:grid-cols-[1.15fr_1fr] lg:p-8">
          {/* 좌측: 서비스 안내 */}
          <div>
            <span className="inline-flex rounded-full bg-sky-50 px-3 py-1 text-[11px] font-bold tracking-wide text-sky-700">
              PREMIUM SERVICE
            </span>

            <h2
              id="premium-title"
              className="mt-4 text-[22px] font-black leading-8 tracking-[-0.02em] text-slate-950"
            >
              결제 후 바로 수시입결검색 프리미엄 기능을 이용할 수 있습니다.
            </h2>

            <p className="mt-3 text-[13px] leading-6 text-slate-500">
              결제가 완료되면 이 페이지에서 바로 입결 검색 화면이 열리고, 내성적,
              지원가능성, 저장기능이 활성화됩니다.
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {FEATURES.map((feature) => (
                <div
                  key={feature.title}
                  className={`rounded-2xl px-3 py-4 ${feature.tone}`}
                >
                  <p className="text-[13px] font-extrabold">{feature.title}</p>
                  <p
                    className={`mt-1 text-[11px] leading-4 ${feature.descTone}`}
                  >
                    {feature.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 우측: 이용권 카드 */}
          <div className="rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[15px] font-extrabold text-slate-950">
                  프리미엄 이용권
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                  ANALYSIS_30D
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-600">
                결제 필요
              </span>
            </div>

            <div className="mt-4 rounded-2xl bg-sky-50 px-4 py-4">
              <p className="text-[10px] font-bold text-sky-600">결제 금액</p>
              <div className="mt-1 flex items-center justify-between gap-3">
                <p className="text-[26px] font-black tracking-[-0.03em] text-slate-950">
                  33,000 <span className="text-base font-extrabold">원</span>
                </p>
                <span className="shrink-0 rounded-full bg-blue-900 px-3 py-1 text-[10px] font-bold text-white">
                  30일 이용권
                </span>
              </div>
            </div>

            <dl className="mt-4 divide-y divide-slate-100">
              {SPECS.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <dt className="text-[11px] font-bold text-sky-600">
                    {spec.label}
                  </dt>
                  <dd className="text-right text-[11px] font-bold text-slate-800">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void handleCheckout()}
                disabled={submitting}
                className="h-11 rounded-xl border border-slate-200 bg-white text-[13px] font-extrabold text-slate-900 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-wait disabled:text-slate-400"
              >
                {submitting ? "결제 요청 중..." : "결제 진행하기"}
              </button>

              <button
                type="button"
                onClick={goToAdmissions}
                className="h-11 rounded-xl bg-slate-50 text-[13px] font-extrabold text-slate-800 transition hover:bg-slate-100"
              >
                일반 입결 검색으로 이동
              </button>
            </div>

            {errorMessage ? (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
                {errorMessage}
              </p>
            ) : null}

            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-4 text-amber-800">
              실제 결제 완료 후에는 결제 성공 처리에서 이용권이 활성화되어야 하며,
              이후 이 페이지에 다시 진입하면 자동으로 입결 검색 화면이 표시됩니다.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
