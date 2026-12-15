"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const CHECKOUT_ENDPOINT = "/api/student/payment/checkout";
const STATUS_ENDPOINT = "/api/student/payment/status";
const SDK_URL = "https://paypro.inicis.com/std/payment/js/INIPayPro_v2.js";
const INTENT_STORAGE_KEY = "susikok-inicis-card-intent-v1";
const ORDER_ID_PATTERN = /^SU[a-f0-9]{32}$/;
type InicisBrowser = Window & {
  INIPayPro?: { requestPayment(fields: Record<string, string>): unknown };
  jQuery?: unknown;
  $?: unknown;
};
type PaymentIntent = { requestKey: string; orderId: string | null; opened: boolean };
type OrderStatusResult = {
  orderId: string;
  status: "paid" | "expired" | "prepared" | "declined" | "pending";
  hasPaidAccess: boolean;
  canStartNewOrder: boolean;
  message: string;
};
let sdkPromise: Promise<void> | null = null;
const openedOrderIds = new Set<string>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readIntent(): PaymentIntent | null {
  let value: unknown;
  try { value = JSON.parse(sessionStorage.getItem(INTENT_STORAGE_KEY) || "null"); }
  catch { throw new Error("결제 중복 방지를 위해 브라우저의 세션 저장소를 확인해 주세요."); }
  if (value === null) return null;
  if (!isRecord(value) || typeof value.requestKey !== "string" ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value.requestKey) ||
      (value.orderId !== null && (typeof value.orderId !== "string" || !ORDER_ID_PATTERN.test(value.orderId))) ||
      typeof value.opened !== "boolean") {
    throw new Error("저장된 결제 연결정보를 확인하지 못했습니다. 거래내역 확인 전에는 다시 결제하지 마세요.");
  }
  return { requestKey: value.requestKey, orderId: value.orderId, opened: value.opened };
}
function writeIntent(value: PaymentIntent | null) {
  try {
    if (value) sessionStorage.setItem(INTENT_STORAGE_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(INTENT_STORAGE_KEY);
  } catch { throw new Error("브라우저의 세션 저장소를 사용할 수 없어 결제를 중단했습니다."); }
}
function sdkReady(): boolean {
  const current = window as InicisBrowser;
  return typeof current.INIPayPro?.requestPayment === "function" &&
    typeof current.jQuery === "function" && typeof current.$ === "function";
}
function loadPaymentSdk(): Promise<void> {
  if (sdkReady()) return Promise.resolve();
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<void>((resolve, reject) => {
    const existing = Array.from(document.scripts).find(script => script.src === SDK_URL);
    const script = existing ?? ((window as InicisBrowser).INIPayPro ? null : document.createElement("script"));
    let done = false;
    const poll = window.setInterval(check, 50);
    const timer = window.setTimeout(fail, 15000);
    function finish(error?: Error) {
      if (done) return;
      done = true;
      if (poll !== undefined) window.clearInterval(poll);
      if (timer !== undefined) window.clearTimeout(timer);
      script?.removeEventListener("load", check);
      script?.removeEventListener("error", fail);
      if (error) {
        if (!existing && script && !(window as InicisBrowser).INIPayPro) script.remove();
        reject(error);
      } else resolve();
    }
    function check() { if (sdkReady()) finish(); }
    function fail() { finish(new Error("결제창 모듈을 불러오지 못했습니다. 네트워크·보안 정책을 확인해 주세요.")); }

    script?.addEventListener("load", check);
    script?.addEventListener("error", fail);
    if (script && !existing) {
      script.src = SDK_URL;
      script.async = true;
      script.charset = "UTF-8";
      document.head.appendChild(script);
    }
    check();
  }).catch(error => { sdkPromise = null; throw error; });
  return sdkPromise;
}
async function lookupOrder(orderId: string): Promise<OrderStatusResult> {
  const response = await fetch(`${STATUS_ENDPOINT}?${new URLSearchParams({ orderId })}`, {
    method: "GET", credentials: "include", cache: "no-store",
  });
  const value: unknown = await response.json().catch(() => null);
  if (!response.ok || !isRecord(value) || value.success !== true) {
    throw new Error(isRecord(value) && typeof value.message === "string"
      ? value.message : "결제 상태를 확인하지 못했습니다. 다시 결제하지 마세요.");
  }
  if (value.orderId !== orderId || typeof value.status !== "string" ||
      !["paid", "expired", "prepared", "declined", "pending"].includes(value.status) ||
      typeof value.hasPaidAccess !== "boolean" || typeof value.canStartNewOrder !== "boolean" ||
      typeof value.message !== "string" || (value.hasPaidAccess && value.status !== "paid")) {
    throw new Error("서버 결제 상태 응답을 확인하지 못했습니다.");
  }
  return { orderId, status: value.status as OrderStatusResult["status"], hasPaidAccess: value.hasPaidAccess,
    canStartNewOrder: value.canStartNewOrder, message: value.message };
}
function paymentFields(value: unknown): { orderId: string; fields: Record<string, string> } {
  if (!isRecord(value) || typeof value.orderId !== "string" || !ORDER_ID_PATTERN.test(value.orderId) ||
      typeof value.expiresAt !== "number" || !Number.isSafeInteger(value.expiresAt) || value.expiresAt <= Date.now() ||
      value.browserOrigin !== window.location.origin || value.callbackOrigin !== window.location.origin ||
      !isRecord(value.fields) || Object.values(value.fields).some(field => typeof field !== "string")) {
    throw new Error("결제 요청정보·운영 주소·만료시간을 확인하지 못했습니다.");
  }
  const fields = value.fields as Record<string, string>;
  let callback: URL;
  try { callback = new URL(fields.P_NEXT_URL); }
  catch { throw new Error("결제 결과 수신 주소를 확인하지 못했습니다."); }
  if (window.location.origin !== "https://susikok.unikok.com" || fields.P_AMT !== "33000" ||
      fields.P_PAY_TYPE !== "CARD" || !/^[A-Za-z0-9]{10}$/.test(fields.P_MID) ||
      fields.P_MID.toLowerCase() === "inipaytest" || fields.P_OID !== value.orderId ||
      !["WEB", "MOBILE"].includes(fields.P_DEVICE_TYPE) || callback.origin !== window.location.origin ||
      callback.pathname !== "/api/student/payment/inicis/callback" || callback.username || callback.password ||
      callback.hash || callback.searchParams.getAll("state").length !== 1 || !callback.searchParams.get("state") ||
      fields.P_CLOSE_URL !== window.location.origin + "/student/strategy") {
    throw new Error("운영 결제 금액·카드 결제·요청 주소를 확인하지 못했습니다.");
  }
  return { orderId: value.orderId, fields: { ...fields } };
}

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
  { label: "서비스 기간", value: "승인 시각부터 30일" },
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
  const [statusBusy, setStatusBusy] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [dismissed, setDismissed] = useState(false);
  const [verifiedAccess, setVerifiedAccess] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const inFlight = useRef(false);
  const payRequested = searchParams.get("pay") === "1";
  const returnedOrderId = searchParams.get("orderId");
  const open = !dismissed && !isPaidMember && !verifiedAccess;

  const close = useCallback(() => {
    if (inFlight.current) return;
    setDismissed(true);
    if (payRequested) router.replace("/student/strategy");
  }, [payRequested, router]);

  function goToAdmissions() {
    if (inFlight.current) return;
    setDismissed(true);
    router.push("/student/admissions");
  }

  const applyStatus = useCallback((result: OrderStatusResult) => {
    const saved = readIntent();
    setStatusMessage(result.message);
    setBlocked(result.status === "pending");
    if (result.hasPaidAccess) {
      if (saved?.orderId === result.orderId) writeIntent(null);
      setVerifiedAccess(true);
      router.refresh();
      return;
    }
    if (result.canStartNewOrder && saved?.orderId === result.orderId) {
      writeIntent(null);
    } else if (result.status === "prepared" && saved?.orderId === result.orderId) {
      // Only a fresh server read may permit reopening the SAME unclaimed order.
      writeIntent({ ...saved, opened: false });
      openedOrderIds.delete(result.orderId);
    }
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    async function checkReturnedOrder() {
      setStatusBusy(true);
      try {
        if (isPaidMember) return;
        const saved = readIntent();
        const orderId = returnedOrderId || saved?.orderId;
        if (!orderId) return;
        if (!ORDER_ID_PATTERN.test(orderId)) throw new Error("결제 주문번호 형식을 확인해 주세요.");
        const result = await lookupOrder(orderId);
        if (!cancelled) applyStatus(result);
      } catch (error) {
        if (!cancelled) {
          setBlocked(true);
          setErrorMessage(error instanceof Error ? error.message : "결제 상태를 확인하지 못했습니다.");
        }
      } finally {
        if (!cancelled) setStatusBusy(false);
      }
    }
    void checkReturnedOrder();
    return () => { cancelled = true; };
  }, [returnedOrderId, isPaidMember, applyStatus]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, close]);

  async function handleCheckStatus() {
    if (inFlight.current) return;
    inFlight.current = true;
    setStatusBusy(true);
    setErrorMessage("");
    try {
      const saved = readIntent();
      const orderId = returnedOrderId || saved?.orderId;
      if (!orderId) {
        setStatusMessage("아직 확인할 결제 주문이 없습니다.");
        setBlocked(false);
        return;
      }
      if (!ORDER_ID_PATTERN.test(orderId)) throw new Error("결제 주문번호를 확인해 주세요.");
      applyStatus(await lookupOrder(orderId));
    } catch (error) {
      setBlocked(true);
      setErrorMessage(error instanceof Error ? error.message : "결제 상태 확인에 실패했습니다.");
    } finally {
      inFlight.current = false;
      setStatusBusy(false);
    }
  }

  async function handleCheckout() {
    if (inFlight.current || submitting || statusBusy || blocked || isPaidMember || verifiedAccess) return;
    inFlight.current = true;
    setSubmitting(true);
    setErrorMessage("");
    let sdkAttempted = false;
    try {
      let intent = readIntent();
      if (intent?.orderId) {
        const status = await lookupOrder(intent.orderId);
        applyStatus(status);
        if (status.hasPaidAccess) return;
        if (status.canStartNewOrder) intent = null;
        else if (status.status !== "prepared") throw new Error(status.message);
        else intent = { ...intent, opened: false };
      }
      if (!intent) {
        intent = { requestKey: crypto.randomUUID(), orderId: null, opened: false };
        writeIntent(intent);
      }
      // No order request until the user clicks the payment button. SDK failure
      // does not silently create an order or retry a PG approval.
      await loadPaymentSdk();
      const res = await fetch(CHECKOUT_ENDPOINT, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ productCode: "ANALYSIS_PASS_30D", requestKey: intent.requestKey,
          device: /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
            (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "MOBILE" : "WEB" }),
      });
      const value: unknown = await res.json().catch(() => null);
      if (!res.ok || !isRecord(value) || value.success !== true) {
        throw new Error(isRecord(value) && typeof value.message === "string"
          ? value.message : "결제 준비 응답을 확인하지 못했습니다. 같은 주문 상태를 먼저 확인해 주세요.");
      }
      const prepared = paymentFields(value);
      if (intent.orderId && intent.orderId !== prepared.orderId) {
        throw new Error("기존 주문번호와 준비된 주문번호가 다릅니다. 결제를 중단합니다.");
      }
      if (openedOrderIds.has(prepared.orderId) || !sdkReady()) {
        throw new Error("결제창 상태를 먼저 확인해 주세요. 자동으로 다시 열지 않습니다.");
      }
      writeIntent({ ...intent, orderId: prepared.orderId, opened: true });
      openedOrderIds.add(prepared.orderId);
      sdkAttempted = true;
      const result = (window as InicisBrowser).INIPayPro!.requestPayment(prepared.fields);
      if (result === false) throw new Error("결제창 요청을 처리하지 못했습니다. 결제 상태를 먼저 확인해 주세요.");
      setBlocked(true);
      setStatusMessage("결제창에서 진행해 주세요. 닫았거나 결과가 불명확하면 아래 ‘결제 상태 다시 확인’을 사용하세요.");
    } catch (error) {
      if (sdkAttempted) setBlocked(true);
      setErrorMessage(error instanceof Error ? error.message : "결제 요청 결과를 확인하지 못했습니다.");
    } finally {
      inFlight.current = false;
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
              결제가 완료되면 서버에서 확인되면 내성적, 지원가능성, 저장기능을 이용할 수 있습니다.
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
                disabled={submitting || statusBusy || blocked}
                className="h-11 rounded-xl border border-slate-200 bg-white text-[13px] font-extrabold text-slate-900 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-wait disabled:text-slate-400"
              >
                {submitting ? "결제 요청 중..." : statusBusy ? "결제 상태 확인 중..." : blocked ? "결제 상태 확인 필요" : "결제 진행하기"}
              </button>

              <button
                type="button"
                onClick={() => void handleCheckStatus()}
                disabled={submitting || statusBusy}
                className="h-11 rounded-xl border border-sky-200 bg-sky-50 text-[13px] font-extrabold text-sky-800 transition hover:bg-sky-100 disabled:cursor-wait disabled:opacity-60"
              >
                {statusBusy ? "상태 확인 중..." : "결제 상태 다시 확인"}
              </button>

              <button
                type="button"
                onClick={goToAdmissions}
                className="h-11 rounded-xl bg-slate-50 text-[13px] font-extrabold text-slate-800 transition hover:bg-slate-100"
              >
                일반 입결 검색으로 이동
              </button>
            </div>

            {statusMessage ? (
              <p role="status" aria-live="polite" className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] font-semibold text-sky-800">
                {statusMessage}
              </p>
            ) : null}

            {errorMessage ? (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
                {errorMessage}
              </p>
            ) : null}

            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-4 text-amber-800">
              서버에서 카드 승인과 이용권 지급을 확인한 뒤 프리미엄 기능을 이용할 수 있습니다.
              이용 기간은 실제 승인 시각부터 720시간(30일)입니다. 결과가 불명확하면 다시 결제하지 말고 결제 상태를 확인해 주세요.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
