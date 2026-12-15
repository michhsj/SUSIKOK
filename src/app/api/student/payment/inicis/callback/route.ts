// src/app/api/student/payment/inicis/callback/route.ts
import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  PaymentConfigError, PAYMENT_DURATION_MS, PAYMENT_FEATURE_CODE, PAYMENT_ORDER_TTL_MS,
  PAYMENT_PRICE_KRW, PAYMENT_PRODUCT_CODE, readSusikokInicisConfig,
  type SusikokInicisConfig,
} from "@/lib/payments/inicis/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VERSION = "susikok-inicis-v1";
const HOSTS = { fc: "fcpaypro.inicis.com", ks: "kspaypro.inicis.com" } as const;
const SAFE_HEADERS = { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };
type Tx = Prisma.TransactionClient;
type Order = Prisma.PaymentOrderGetPayload<{ include: { transactions: true; entitlements: true } }>;
type State = { v: 1; o: string; t: string; m: string; n: string; i: number; e: number };
type Metadata = {
  version: typeof VERSION; phase: string; mid: string; nonce: string; issuedAt: number; expiresAt: number;
  claimId?: string; authTid?: string; idc?: "fc" | "ks"; claimedAt?: number;
};
type Claim = { orderId: string; publicOrderId: string; userId: string; transactionId: string;
  claimId: string; authTid: string; idc: "fc" | "ks"; metadata: Metadata };
type ClaimResult = { kind: "claimed"; claim: Claim } | { kind: "paid" | "pending" | "not_completed" };
class CallbackError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); this.name = "CallbackError"; }
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function fail(code: string, message: string): never { throw new CallbackError(409, code, message); }
function metadata(value: Prisma.JsonValue | null): Metadata {
  if (!isRecord(value) || value.version !== VERSION || typeof value.phase !== "string" ||
      typeof value.mid !== "string" || typeof value.nonce !== "string" || !/^[a-f0-9]{32}$/.test(value.nonce) ||
      typeof value.issuedAt !== "number" || !Number.isSafeInteger(value.issuedAt) ||
      typeof value.expiresAt !== "number" || !Number.isSafeInteger(value.expiresAt) ||
      value.expiresAt - value.issuedAt !== PAYMENT_ORDER_TTL_MS) {
    fail("ORDER_METADATA_INVALID", "저장된 결제 연결정보를 확인해 주세요.");
  }
  return value as unknown as Metadata;
}
function signedState(token: string | null, config: SusikokInicisConfig): State {
  if (!token || token.length > 2000) fail("INVALID_PAYMENT_STATE", "결제 연결정보가 올바르지 않습니다.");
  const parts = token.split(".");
  if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[1])) {
    fail("INVALID_PAYMENT_STATE", "결제 연결정보가 올바르지 않습니다.");
  }
  const expected = createHmac("sha256", config.stateSecret).update(parts[0]).digest();
  const actual = Buffer.from(parts[1], "base64url");
  if (actual.toString("base64url") !== parts[1] || actual.length !== expected.length || !timingSafeEqual(expected, actual)) {
    fail("INVALID_PAYMENT_STATE", "결제 연결정보 서명을 확인하지 못했습니다.");
  }
  let value: unknown;
  try { value = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")); }
  catch { fail("INVALID_PAYMENT_STATE", "결제 연결정보를 읽지 못했습니다."); }
  if (!isRecord(value) || value.v !== 1 || typeof value.o !== "string" || !/^SU[a-f0-9]{32}$/.test(value.o) ||
      typeof value.t !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(value.t) || value.m !== config.mid ||
      typeof value.n !== "string" || !/^[a-f0-9]{32}$/.test(value.n) ||
      typeof value.i !== "number" || !Number.isSafeInteger(value.i) ||
      typeof value.e !== "number" || !Number.isSafeInteger(value.e) ||
      value.i > Date.now() + 30000 || value.e <= Date.now() || value.e - value.i !== PAYMENT_ORDER_TTL_MS) {
    fail("INVALID_PAYMENT_STATE", "결제 연결정보가 만료됐거나 올바르지 않습니다. 주문 상태를 확인해 주세요.");
  }
  return value as unknown as State;
}
async function limitedText(stream: ReadableStream<Uint8Array> | null, limit: number): Promise<string> {
  if (!stream) throw new CallbackError(400, "EMPTY_RESPONSE", "결제 응답이 없습니다.");
  const reader = stream.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) { await reader.cancel(); throw new CallbackError(413, "RESPONSE_TOO_LARGE", "결제 응답 크기를 확인해 주세요."); }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally { reader.releaseLock(); }
}
function parseForm(text: string): URLSearchParams {
  const values = new URLSearchParams(text);
  const seen = new Set<string>();
  for (const key of values.keys()) {
    if (seen.has(key)) throw new CallbackError(400, "DUPLICATE_FIELD", "결제 응답 항목이 중복됐습니다.");
    seen.add(key);
  }
  return values;
}
function field(values: URLSearchParams, key: string, maxBytes: number): string {
  const value = values.get(key);
  if (!value || /[\u0000-\u001f\u007f]/.test(value) || Buffer.byteLength(value, "utf8") > maxBytes) {
    throw new CallbackError(400, "INVALID_PAYMENT_FIELD", "결제 응답 항목을 확인해 주세요.");
  }
  return value;
}
async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await prisma.$transaction(fn, { isolationLevel: "Serializable", maxWait: 5000, timeout: 12000 }); }
    catch (error) {
      if (isRecord(error) && error.code === "P2034" && attempt < 2) continue;
      throw error;
    }
  }
}
async function lockedOrder(tx: Tx, publicOrderId: string, userId: string): Promise<Order> {
  const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM public."User" WHERE id = ${userId} FOR UPDATE`;
  if (!locked.length) fail("STUDENT_UNAVAILABLE", "학생 계정을 확인해 주세요.");
  const order = await tx.paymentOrder.findUnique({ where: { orderId: publicOrderId }, include: { transactions: true, entitlements: true } });
  if (!order || order.userId !== userId) fail("ORDER_NOT_FOUND", "결제 주문을 찾을 수 없습니다.");
  return order;
}
function validateOrder(order: Order, state: State): { payment: Order["transactions"][number]; saved: Metadata } {
  if (order.provider !== "INICIS" || order.productCode !== PAYMENT_PRODUCT_CODE || order.amount !== PAYMENT_PRICE_KRW ||
      order.currency !== "KRW" || order.transactions.length !== 1) fail("ORDER_MISMATCH", "저장된 주문정보를 확인해 주세요.");
  const payment = order.transactions[0];
  const saved = metadata(payment.rawResponseJson);
  if (payment.id !== state.t || payment.userId !== order.userId || payment.provider !== "INICIS" ||
      payment.amount !== PAYMENT_PRICE_KRW || saved.mid !== state.m || saved.nonce !== state.n ||
      saved.issuedAt !== state.i || saved.expiresAt !== state.e) fail("ORDER_STATE_MISMATCH", "주문 연결정보가 일치하지 않습니다.");
  return { payment, saved };
}
function hasRecordedEntitlement(order: Order): boolean {
  return order.entitlements.length === 1 && order.entitlements[0].userId === order.userId &&
    order.entitlements[0].featureCode === PAYMENT_FEATURE_CODE && order.entitlements[0].grantType === "PAYMENT";
}
async function claimApproval(initial: Order, state: State, form: URLSearchParams): Promise<ClaimResult> {
  return transaction(async tx => {
    const order = await lockedOrder(tx, state.o, initial.userId);
    const { payment, saved } = validateOrder(order, state);
    if (order.status === "PAID" && payment.status === "APPROVED") {
      return { kind: hasRecordedEntitlement(order) ? "paid" : "pending" };
    }
    if (order.status !== "PENDING") fail("ORDER_NOT_PENDING", "이 주문은 승인할 수 없습니다. 주문내역을 확인해 주세요.");
    if (saved.phase === "APPROVING" || saved.phase === "REVIEW") return { kind: "pending" };
    if (payment.status !== "READY" || saved.phase !== "PREPARED" || payment.providerPaymentKey !== null ||
        payment.providerTransactionId !== null || saved.expiresAt <= Date.now()) {
      fail("ORDER_NOT_PREPARED", "주문 상태를 확인한 뒤 다시 진행해 주세요.");
    }
    const user = await tx.user.findUnique({ where: { id: order.userId }, select: { role: true, isActive: true } });
    if (!user || !user.isActive || user.role !== "STUDENT") fail("STUDENT_UNAVAILABLE", "활성 학생 계정을 확인해 주세요.");
    const status = field(form, "P_STATUS", 8);
    if (status !== "00") {
      // No approval claim was made. Do not claim that PG cancellation/refund occurred.
      return { kind: "not_completed" };
    }
    if (field(form, "P_MID", 10) !== state.m || field(form, "P_OID", 40) !== order.orderId ||
        field(form, "P_AMT", 9) !== String(PAYMENT_PRICE_KRW)) fail("AUTH_ORDER_MISMATCH", "인증결과와 주문이 일치하지 않습니다.");
    const authTid = field(form, "P_AUTH_TID", 40);
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(authTid)) fail("AUTH_TID_INVALID", "인증 거래번호를 확인해 주세요.");
    const idc = field(form, "P_IDCNAME", 3);
    if (idc !== "fc" && idc !== "ks") fail("IDC_FORBIDDEN", "운영 결제 승인 서버를 확인해 주세요.");
    const charset = form.get("P_CHARSET");
    if (charset && charset.toUpperCase() !== "UTF-8") fail("CHARSET_UNSUPPORTED", "UTF-8 결제 응답만 허용합니다.");
    const claimId = randomUUID();
    const claimedAt = Date.now();
    const claimedMetadata: Metadata = { ...saved, phase: "APPROVING", claimId, authTid, idc, claimedAt };
    await tx.paymentTransaction.update({ where: { id: payment.id }, data: {
      providerPaymentKey: authTid, rawResponseJson: claimedMetadata as unknown as Prisma.InputJsonObject,
    } });
    return { kind: "claimed", claim: { orderId: order.id, publicOrderId: order.orderId, userId: order.userId,
      transactionId: payment.id, claimId, authTid, idc, metadata: claimedMetadata } };
  });
}

function approvedAtKst(date: string, time: string): Date {
  if (!/^\d{8}$/.test(date) || !/^\d{6}$/.test(time)) fail("APPROVAL_TIME_INVALID", "승인 시각을 확인해 주세요.");
  const y = Number(date.slice(0, 4)), m = Number(date.slice(4, 6)), d = Number(date.slice(6, 8));
  const h = Number(time.slice(0, 2)), min = Number(time.slice(2, 4)), sec = Number(time.slice(4, 6));
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31 || h > 23 || min > 59 || sec > 59) {
    fail("APPROVAL_TIME_INVALID", "승인 날짜·시각을 확인해 주세요.");
  }
  const value = new Date(Date.UTC(y, m - 1, d, h - 9, min, sec));
  const roundTrip = new Date(value.getTime() + 9 * 3600000).toISOString();
  if (roundTrip.slice(0, 10).replaceAll("-", "") !== date || roundTrip.slice(11, 19).replaceAll(":", "") !== time) {
    fail("APPROVAL_TIME_INVALID", "실제 존재하는 승인 날짜·시각이 필요합니다.");
  }
  return value;
}
async function requestApproval(claim: Claim, config: SusikokInicisConfig): Promise<URLSearchParams> {
  // The IDC comes from a validated allowlist, never a request-provided URL.
  const url = "https://" + HOSTS[claim.idc] + "/payment/v1/rest/payAppl.ini";
  const response = await fetch(url, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
    body: new URLSearchParams({ P_MID: config.mid, P_AUTH_TID: claim.authTid,
      P_AMT: String(PAYMENT_PRICE_KRW), P_CHARSET: "UTF-8" }).toString(),
  });
  if (!response.ok) throw new CallbackError(502, "PG_STATUS_UNKNOWN", "승인 상태를 확인 중입니다. 다시 결제하지 마세요.");
  return parseForm(await limitedText(response.body, 65536));
}
async function finishDeclined(claim: Claim, code: string): Promise<void> {
  await transaction(async tx => {
    const order = await lockedOrder(tx, claim.publicOrderId, claim.userId);
    const payment = order.transactions.find(p => p.id === claim.transactionId);
    if (!payment) fail("CLAIM_MISMATCH", "승인 처리정보를 확인해 주세요.");
    const saved = metadata(payment.rawResponseJson);
    if (order.status === "PAID" || payment.status === "APPROVED") return;
    if (saved.claimId !== claim.claimId || payment.status !== "READY" || saved.phase !== "APPROVING") fail("CLAIM_MISMATCH", "승인 처리권이 일치하지 않습니다.");
    await tx.paymentTransaction.update({ where: { id: payment.id }, data: { status: "FAILED",
      rawResponseJson: { ...saved, phase: "DECLINED", resultCode: code } as unknown as Prisma.InputJsonObject } });
    await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "FAILED" } });
  });
}
async function markReview(claim: Claim): Promise<boolean> {
  return transaction(async tx => {
    const order = await lockedOrder(tx, claim.publicOrderId, claim.userId);
    const payment = order.transactions.find(p => p.id === claim.transactionId);
    if (!payment) fail("CLAIM_MISMATCH", "승인 처리정보를 확인해 주세요.");
    const saved = metadata(payment.rawResponseJson);
    // A lost DB response does not mean the successful commit should be undone.
    if (order.status === "PAID" && payment.status === "APPROVED") return hasRecordedEntitlement(order);
    if (order.status === "FAILED" && payment.status === "FAILED") return false;
    if (saved.claimId !== claim.claimId) fail("CLAIM_MISMATCH", "승인 처리권이 일치하지 않습니다.");
    await tx.paymentTransaction.update({ where: { id: payment.id }, data: {
      rawResponseJson: { ...saved, phase: "REVIEW", lastCode: "APPROVAL_OR_COMMIT_UNKNOWN" } as unknown as Prisma.InputJsonObject,
    } });
    // Keep order PENDING; no new payment, entitlement or cancellation is inferred.
    return false;
  });
}
async function commitApproved(claim: Claim, result: URLSearchParams, config: SusikokInicisConfig): Promise<void> {
  const approvalTid = field(result, "P_APPL_TID", 40);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(approvalTid) || field(result, "P_MID", 10) !== config.mid ||
      field(result, "P_OID", 40) !== claim.publicOrderId || field(result, "P_AUTH_TID", 40) !== claim.authTid ||
      field(result, "P_AMT", 9) !== String(PAYMENT_PRICE_KRW) || field(result, "P_TYPE", 16) !== "CARD") {
    fail("APPROVAL_RESULT_MISMATCH", "승인결과 대조가 필요합니다. 다시 결제하지 마세요.");
  }
  const approvalDate = field(result, "P_APPL_DT", 8), approvalTime = field(result, "P_APPL_TM", 6);
  const approvedAt = approvedAtKst(approvalDate, approvalTime);
  const expiresAt = new Date(approvedAt.getTime() + PAYMENT_DURATION_MS);
  await transaction(async tx => {
    const order = await lockedOrder(tx, claim.publicOrderId, claim.userId);
    const payment = order.transactions.find(p => p.id === claim.transactionId);
    if (!payment) fail("CLAIM_MISMATCH", "승인 처리정보를 확인해 주세요.");
    const saved = metadata(payment.rawResponseJson);
    if (order.status === "PAID" && payment.status === "APPROVED") {
      if (payment.providerTransactionId !== approvalTid || payment.approvedAt?.getTime() !== approvedAt.getTime() || !hasRecordedEntitlement(order)) {
        fail("PAID_ORDER_MISMATCH", "기존 승인·이용권 기록을 확인해 주세요.");
      }
      return;
    }
    if (order.status !== "PENDING" || payment.status !== "READY" || saved.phase !== "APPROVING" ||
        saved.claimId !== claim.claimId || saved.authTid !== claim.authTid || saved.mid !== config.mid ||
        order.amount !== PAYMENT_PRICE_KRW || payment.amount !== PAYMENT_PRICE_KRW ||
        order.productCode !== PAYMENT_PRODUCT_CODE || order.provider !== "INICIS" || order.currency !== "KRW" ||
        payment.userId !== order.userId || payment.provider !== "INICIS" || payment.providerPaymentKey !== claim.authTid) {
      fail("CLAIM_MISMATCH", "승인 처리 상태가 일치하지 않습니다.");
    }
    if (approvedAt.getTime() < order.requestedAt.getTime() - 300000 || approvedAt.getTime() > Date.now() + 300000) {
      fail("APPROVAL_TIME_OUT_OF_RANGE", "승인 시각 대조가 필요합니다.");
    }
    // Serialize approval IDs across users as this existing schema has no unique TID constraint.
    const lockKey = "susikok:inicis:approval:" + config.mid + ":" + approvalTid;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))::text AS locked`;
    const other = await tx.paymentTransaction.findFirst({ where: {
      provider: "INICIS", providerTransactionId: approvalTid, id: { not: payment.id },
    }, select: { id: true } });
    if (other) fail("DUPLICATE_APPROVAL_TID", "이미 처리된 승인 거래번호입니다.");
    if (order.entitlements.length) fail("ENTITLEMENT_ALREADY_EXISTS", "기존 주문 이용권을 확인해 주세요.");
    const access = await tx.userEntitlement.findFirst({ where: {
      userId: order.userId, featureCode: PAYMENT_FEATURE_CODE, status: "ACTIVE", expiresAt: { gt: new Date() },
    }, select: { id: true } });
    if (access) fail("ACCESS_CHANGED_REVIEW_REQUIRED", "기존 이용권과 결제 기록을 함께 확인해야 합니다.");
    // The user's subscription and PG approval are persisted in ONE DB transaction.
    await tx.paymentTransaction.update({ where: { id: payment.id }, data: {
      status: "APPROVED", providerTransactionId: approvalTid, approvedAt,
      rawResponseJson: { ...saved, phase: "APPROVED", approvalDate, approvalTime, approvalTid, resultCode: "00" } as unknown as Prisma.InputJsonObject,
    } });
    await tx.userEntitlement.create({ data: {
      userId: order.userId, paymentOrderId: order.id, featureCode: PAYMENT_FEATURE_CODE,
      grantType: "PAYMENT", status: expiresAt.getTime() > Date.now() ? "ACTIVE" : "EXPIRED",
      startsAt: approvedAt, expiresAt, allowedSubmissionCount: 1, usedSubmissionCount: 0, analysisUnlimited: true,
      memo: "INIpay PRO 카드 승인으로 지급",
    } });
    await tx.paymentOrder.update({ where: { id: order.id }, data: { status: "PAID", paidAt: approvedAt } });
  });
}
function resultRedirect(config: SusikokInicisConfig, orderId: string, status: "paid" | "pending" | "not_completed" | "declined") {
  const url = new URL("/student/strategy", config.origin);
  url.searchParams.set("payment", status);
  url.searchParams.set("orderId", orderId);
  return NextResponse.redirect(url, { status: 303, headers: SAFE_HEADERS });
}

/** Signed PG callback. No cross-site login cookie is required or trusted. */
export async function POST(request: NextRequest) {
  let claim: Claim | null = null;
  let config: SusikokInicisConfig | null = null;
  try {
    config = readSusikokInicisConfig();
    const query = new URL(request.url).searchParams;
    if (query.getAll("state").length !== 1) fail("INVALID_PAYMENT_STATE", "결제 연결정보가 올바르지 않습니다.");
    const state = signedState(query.get("state"), config);
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.split(";")[0].trim().toLowerCase() !== "application/x-www-form-urlencoded" ||
        /charset\s*=\s*["']?(?!utf-8(?:[;\s"']|$))/i.test(contentType)) {
      throw new CallbackError(415, "FORM_UTF8_REQUIRED", "UTF-8 결제 결과 응답만 허용합니다.");
    }
    const form = parseForm(await limitedText(request.body, 16384));
    const initial = await prisma.paymentOrder.findUnique({ where: { orderId: state.o }, include: { transactions: true, entitlements: true } });
    if (!initial) fail("ORDER_NOT_FOUND", "결제 주문을 찾을 수 없습니다.");
    const claimed = await claimApproval(initial, state, form);
    if (claimed.kind !== "claimed") return resultRedirect(config, state.o, claimed.kind);
    claim = claimed.claim;
    // Never retry PG approval. A timeout does not prove that no charge occurred.
    const result = await requestApproval(claim, config);
    const code = field(result, "P_STATUS", 8);
    if (!/^[A-Za-z0-9]{2,8}$/.test(code)) fail("PG_STATUS_INVALID", "승인결과 대조가 필요합니다.");
    if (code !== "00") {
      await finishDeclined(claim, code);
      return resultRedirect(config, state.o, "declined");
    }
    await commitApproved(claim, result, config);
    return resultRedirect(config, state.o, "paid");
  } catch (error) {
    if (claim && config) {
      let committed = false;
      try { committed = await markReview(claim); }
      catch { console.error("[susikok/inicis/callback] REVIEW_WRITE_FAILED"); }
      return resultRedirect(config, claim.publicOrderId, committed ? "paid" : "pending");
    }
    if (error instanceof CallbackError || error instanceof PaymentConfigError) {
      return NextResponse.json({ success: false, code: error.code, message: error.message }, { status: error.status, headers: SAFE_HEADERS });
    }
    console.error("[susikok/inicis/callback] CALLBACK_INTERNAL_ERROR");
    return NextResponse.json({ success: false, code: "CALLBACK_INTERNAL_ERROR", message: "결제 결과를 확인하지 못했습니다. 거래내역 확인 전에는 다시 결제하지 마세요." }, { status: 500, headers: SAFE_HEADERS });
  }
}
