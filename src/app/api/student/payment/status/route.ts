// src/app/api/student/payment/status/route.ts
import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  PAYMENT_DURATION_MS, PAYMENT_FEATURE_CODE, PAYMENT_PRICE_KRW, PAYMENT_PRODUCT_CODE,
} from "@/lib/payments/inicis/config";
import { getCurrentUser } from "@/lib/auth/getCurrentUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "no-store, private", Pragma: "no-cache", "X-Content-Type-Options": "nosniff" };
function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: HEADERS });
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Owner-only read. Never submits approval, grants/revokes access, or changes orders. */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user?.id) return json({ success: false, code: "LOGIN_REQUIRED", message: "학생 계정으로 다시 로그인해 주세요." }, 401);
    const account = await prisma.user.findUnique({ where: { id: user.id }, select: { isActive: true, role: true } });
    if (!account || !account.isActive || account.role !== "STUDENT") {
      return json({ success: false, code: "STUDENT_REQUIRED", message: "활성 학생 계정으로 확인해 주세요." }, 403);
    }
    const query = new URL(request.url).searchParams;
    const orderId = query.get("orderId");
    if (query.getAll("orderId").length !== 1 || !orderId || !/^SU[a-f0-9]{32}$/.test(orderId)) {
      return json({ success: false, code: "INVALID_ORDER_ID", message: "결제 주문번호를 확인해 주세요." }, 400);
    }
    const order = await prisma.paymentOrder.findFirst({ where: {
      orderId, userId: user.id, provider: "INICIS", productCode: PAYMENT_PRODUCT_CODE,
    }, include: { transactions: true, entitlements: true } });
    if (!order) return json({ success: false, code: "ORDER_NOT_FOUND", message: "본인의 결제 주문을 찾을 수 없습니다." }, 404);
    const payment = order.transactions.length === 1 ? order.transactions[0] : null;
    const raw = payment?.rawResponseJson;
    const phase = record(raw) && raw.version === "susikok-inicis-v1" && typeof raw.phase === "string" ? raw.phase : "UNKNOWN";
    const approved = order.status === "PAID" && order.amount === PAYMENT_PRICE_KRW && order.currency === "KRW" &&
      payment?.status === "APPROVED" && payment.provider === "INICIS" && payment.userId === user.id &&
      payment.amount === PAYMENT_PRICE_KRW && !!payment.providerTransactionId && !!payment.approvedAt &&
      order.paidAt?.getTime() === payment.approvedAt.getTime();
    const entitlement = order.entitlements.length === 1 ? order.entitlements[0] : null;
    const linked = !!(approved && entitlement && entitlement.userId === user.id &&
      entitlement.featureCode === PAYMENT_FEATURE_CODE && entitlement.grantType === "PAYMENT" &&
      entitlement.startsAt.getTime() === payment!.approvedAt!.getTime() &&
      entitlement.expiresAt.getTime() - entitlement.startsAt.getTime() === PAYMENT_DURATION_MS);
    const now = Date.now();
    const hasPaidAccess = linked && entitlement!.status === "ACTIVE" && entitlement!.startsAt.getTime() <= now &&
      entitlement!.expiresAt.getTime() > now;
    let status: "paid" | "expired" | "prepared" | "declined" | "pending" = "pending";
    let canStartNewOrder = false;
    let message = "결제 처리 상태를 확인해야 합니다. 다시 결제하지 마세요.";
    if (hasPaidAccess) {
      status = "paid";
      message = "결제 승인과 30일 이용권 반영을 확인했습니다.";
    } else if (linked && entitlement!.expiresAt.getTime() <= now) {
      status = "expired";
      canStartNewOrder = true;
      message = "기존 결제의 이용 기간이 만료됐습니다.";
    } else if (order.status === "FAILED" && payment?.status === "FAILED" && phase === "DECLINED") {
      status = "declined";
      canStartNewOrder = true;
      message = "서버에서 결제 승인 실패를 확인했습니다. 다시 결제를 시작할 수 있습니다.";
    } else if (order.status === "PENDING" && payment?.status === "READY" && phase === "PREPARED" && record(raw) &&
        typeof raw.expiresAt === "number" && Number.isSafeInteger(raw.expiresAt) && raw.expiresAt > now &&
        !payment.providerPaymentKey && !payment.providerTransactionId) {
      status = "prepared";
      message = "승인 요청 전의 준비된 주문입니다. 같은 주문으로 결제창을 열 수 있습니다.";
    }
    return json({ success: true, orderId, status, hasPaidAccess, canStartNewOrder, message,
      startsAt: linked ? entitlement!.startsAt.toISOString() : null,
      expiresAt: linked ? entitlement!.expiresAt.toISOString() : null,
    });
  } catch {
    console.error("[susikok/inicis/status] STATUS_READ_FAILED");
    return json({ success: false, code: "STATUS_READ_FAILED", message: "결제 상태를 확인하지 못했습니다. 확인 전에는 다시 결제하지 마세요." }, 500);
  }
}
