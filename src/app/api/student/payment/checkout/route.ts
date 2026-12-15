// src/app/api/student/payment/checkout/route.ts
import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/getCurrentUser";
import {
  PaymentConfigError,
  PAYMENT_FEATURE_CODE,
  PAYMENT_GOODS_NAME,
  PAYMENT_ORDER_TTL_MS,
  PAYMENT_PRICE_KRW,
  PAYMENT_PRODUCT_CODE,
  readSusikokInicisConfig,
  type SusikokInicisConfig,
} from "@/lib/payments/inicis/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CALLBACK_PATH = "/api/student/payment/inicis/callback";
const REQUEST_KEY_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const BODY_LIMIT_BYTES = 4096;
const METADATA_VERSION = "susikok-inicis-v1";
const SAFE_HEADERS = {
  "Cache-Control": "no-store, private",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
};

class CheckoutError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
    this.name = "CheckoutError";
  }
}

type PreparedMetadata = {
  version: typeof METADATA_VERSION;
  phase: "PREPARED";
  mid: string;
  nonce: string;
  issuedAt: number;
  expiresAt: number;
};
type PreparedCheckout = {
  id: string;
  orderId: string;
  transactionId: string;
  amount: number;
  buyerName: string;
  metadata: PreparedMetadata;
};

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: SAFE_HEADERS });
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function conflict(code: string, message: string): never {
  throw new CheckoutError(409, code, message);
}

async function readBody(request: NextRequest): Promise<Record<string, unknown>> {
  const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new CheckoutError(415, "JSON_REQUIRED", "JSON 형식으로 결제를 요청해 주세요.");
  }
  if (!request.body) throw new CheckoutError(400, "BODY_REQUIRED", "결제 요청정보가 없습니다.");
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > BODY_LIMIT_BYTES) {
        await reader.cancel();
        throw new CheckoutError(413, "BODY_TOO_LARGE", "결제 요청정보가 너무 큽니다.");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const body: unknown = JSON.parse(text);
    if (!isRecord(body)) throw new Error("invalid_json_object");
    return body;
  } catch (error) {
    if (error instanceof CheckoutError) throw error;
    throw new CheckoutError(400, "INVALID_BODY", "결제 요청정보를 확인해 주세요.");
  } finally {
    reader.releaseLock();
  }
}

function parsePreparedMetadata(value: Prisma.JsonValue | null): PreparedMetadata | null {
  if (!isRecord(value) || value.version !== METADATA_VERSION || value.phase !== "PREPARED" ||
      typeof value.mid !== "string" || typeof value.nonce !== "string" ||
      !/^[a-f0-9]{32}$/.test(value.nonce) ||
      typeof value.issuedAt !== "number" || !Number.isSafeInteger(value.issuedAt) ||
      typeof value.expiresAt !== "number" || !Number.isSafeInteger(value.expiresAt) ||
      value.expiresAt - value.issuedAt !== PAYMENT_ORDER_TTL_MS) return null;
  return {
    version: METADATA_VERSION, phase: "PREPARED", mid: value.mid, nonce: value.nonce,
    issuedAt: value.issuedAt, expiresAt: value.expiresAt,
  };
}

function buyerName(name: string): string {
  const chars = Array.from(name.trim() || "학생");
  while (Buffer.byteLength(chars.join(""), "utf8") > 30) chars.pop();
  return chars.join("") || "학생";
}

async function prepareOrder(userId: string, requestKey: string, config: SusikokInicisConfig): Promise<PreparedCheckout> {
  // The same user/key maps to one public order number even after a lost response.
  // This is not authorization: ownership is checked in the DB on every request.
  const orderId = "SU" + createHash("sha256").update(userId + "\0" + requestKey, "utf8").digest("hex").slice(0, 32);

  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async tx => {
        // Serialize this student's purchase intents before checking existing access/orders.
        const locked = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM public."User" WHERE id = ${userId} FOR UPDATE
        `;
        if (!locked.length) throw new CheckoutError(401, "LOGIN_REQUIRED", "학생 계정으로 다시 로그인해 주세요.");
        const user = await tx.user.findUnique({
          where: { id: userId }, select: { id: true, name: true, role: true, isActive: true },
        });
        if (!user || !user.isActive || user.role !== "STUDENT") {
          throw new CheckoutError(403, "STUDENT_REQUIRED", "활성 학생 계정으로만 결제할 수 있습니다.");
        }

        const now = Date.now();
        const existing = await tx.paymentOrder.findUnique({ where: { orderId }, include: { transactions: true } });
        if (existing) {
          if (existing.userId !== userId || existing.provider !== "INICIS" ||
              existing.productCode !== PAYMENT_PRODUCT_CODE || existing.amount !== PAYMENT_PRICE_KRW || existing.currency !== "KRW") {
            conflict("ORDER_MISMATCH", "기존 결제 주문정보가 일치하지 않습니다.");
          }
          if (existing.status !== "PENDING" || existing.transactions.length !== 1) {
            conflict("ORDER_STATUS_CHECK_REQUIRED", "기존 주문 상태를 확인해 주세요. 같은 결제를 반복하지 마세요.");
          }
          const transaction = existing.transactions[0];
          const metadata = parsePreparedMetadata(transaction.rawResponseJson);
          if (transaction.status !== "READY" || transaction.provider !== "INICIS" ||
              transaction.userId !== userId || transaction.amount !== PAYMENT_PRICE_KRW ||
              transaction.providerPaymentKey !== null || transaction.providerTransactionId !== null ||
              !metadata || metadata.mid !== config.mid || metadata.expiresAt <= now || metadata.issuedAt > now + 30000) {
            conflict("ORDER_STATUS_CHECK_REQUIRED", "주문 준비 시간이 만료됐거나 처리 중입니다. 주문 상태를 확인해 주세요.");
          }
          const access = await tx.userEntitlement.findFirst({ where: {
            userId, featureCode: PAYMENT_FEATURE_CODE, status: "ACTIVE", expiresAt: { gt: new Date(now) },
          }, select: { id: true } });
          if (access) conflict("ALREADY_HAS_ACCESS", "이미 유효한 이용권이 있습니다. 중복 결제하지 마세요.");
          return { id: existing.id, orderId, transactionId: transaction.id, amount: existing.amount,
            buyerName: buyerName(user.name), metadata };
        }

        const entitlement = await tx.userEntitlement.findFirst({ where: {
          userId, featureCode: PAYMENT_FEATURE_CODE, status: "ACTIVE", expiresAt: { gt: new Date(now) },
        }, select: { id: true } });
        if (entitlement) conflict("ALREADY_HAS_ACCESS", "이미 유효한 이용권이 있습니다. 만료 후 구매해 주세요.");

        const held = await tx.paymentOrder.findFirst({
          where: { userId, provider: "INICIS", productCode: PAYMENT_PRODUCT_CODE,
            OR: [{ status: "PENDING" }, { status: "PAID", entitlements: { none: {} } }] },
          select: { id: true },
        });
        // Never release a purchase solely on elapsed time: PG outcome may be unknown.
        if (held) conflict("OTHER_ORDER_IN_PROGRESS", "기존 결제의 처리 상태를 먼저 확인해 주세요. 다시 결제하지 마세요.");

        const metadata: PreparedMetadata = {
          version: METADATA_VERSION, phase: "PREPARED", mid: config.mid,
          nonce: randomBytes(16).toString("hex"), issuedAt: now, expiresAt: now + PAYMENT_ORDER_TTL_MS,
        };
        const order = await tx.paymentOrder.create({ data: {
          userId, orderId, productCode: PAYMENT_PRODUCT_CODE, productName: PAYMENT_GOODS_NAME,
          amount: PAYMENT_PRICE_KRW, currency: "KRW", provider: "INICIS", status: "PENDING", requestedAt: new Date(now),
        } });
        const transaction = await tx.paymentTransaction.create({ data: {
          paymentOrderId: order.id, userId, provider: "INICIS", status: "READY", amount: PAYMENT_PRICE_KRW,
          // Internal request metadata only: no card details, Hash Key or state secret.
          rawResponseJson: metadata as unknown as Prisma.InputJsonObject,
        } });
        return { id: order.id, orderId, transactionId: transaction.id, amount: PAYMENT_PRICE_KRW,
          buyerName: buyerName(user.name), metadata };
      }, { isolationLevel: "Serializable", maxWait: 5000, timeout: 12000 });
    } catch (error) {
      const code = isRecord(error) ? error.code : undefined;
      if (code === "P2034" && attempt < 2) continue;
      if (code === "P2002") conflict("ORDER_CONFLICT", "기존 주문이 있습니다. 동일한 요청으로 상태를 확인해 주세요.");
      throw error;
    }
  }
}

function paymentFields(order: PreparedCheckout, config: SusikokInicisConfig, device: "WEB" | "MOBILE") {
  // The callback must verify this signature/expiry AND the saved order/transaction
  // before claiming and submitting a PG approval request. A signed state is not payment proof.
  const state = {
    v: 1, o: order.orderId, t: order.transactionId, m: config.mid, n: order.metadata.nonce,
    i: order.metadata.issuedAt, e: order.metadata.expiresAt,
  };
  const payload = Buffer.from(JSON.stringify(state), "utf8").toString("base64url");
  const signature = createHmac("sha256", config.stateSecret).update(payload).digest("base64url");
  const callback = new URL(CALLBACK_PATH, config.origin);
  callback.searchParams.set("state", payload + "." + signature);
  if (Buffer.byteLength(callback.toString(), "utf8") > 500) {
    throw new CheckoutError(503, "CALLBACK_URL_TOO_LONG", "결제 결과 수신 주소 설정을 확인해 주세요.");
  }
  const timestamp = String(Date.now());
  const amount = String(order.amount);
  return {
    P_MID: config.mid, P_OID: order.orderId, P_PAY_TYPE: "CARD", P_DEVICE_TYPE: device,
    P_IDCCODE: "Y", P_AMT: amount, P_GOODS: PAYMENT_GOODS_NAME, P_UNAME: order.buyerName,
    P_NEXT_URL: callback.toString(), P_CLOSE_URL: config.origin + "/student/strategy",
    P_CHARSET: "UTF-8", P_TIMESTAMP: timestamp,
    P_CHKFAKE: createHash("sha512").update(amount + order.orderId + timestamp + config.hashKey, "utf8").digest("base64"),
  };
}

/** Prepare a saved order only. This route never calls PG approval or grants access. */
export async function POST(request: NextRequest) {
  try {
    const config = readSusikokInicisConfig();
    if (request.headers.get("origin") !== config.origin) {
      throw new CheckoutError(403, "ORIGIN_FORBIDDEN", "수시콕 운영 화면에서 결제를 시작해 주세요.");
    }
    const user = await getCurrentUser();
    if (!user?.id) throw new CheckoutError(401, "LOGIN_REQUIRED", "학생 계정으로 다시 로그인해 주세요.");
    const body = await readBody(request);
    if (Object.keys(body).some(key => !["productCode", "requestKey", "device"].includes(key)) ||
        body.productCode !== PAYMENT_PRODUCT_CODE || typeof body.requestKey !== "string" ||
        !REQUEST_KEY_PATTERN.test(body.requestKey) || (body.device !== "WEB" && body.device !== "MOBILE")) {
      throw new CheckoutError(400, "INVALID_CHECKOUT_REQUEST", "결제 화면에서 상품·중복방지키·기기 정보를 확인해 주세요.");
    }
    const prepared = await prepareOrder(user.id, body.requestKey.toLowerCase(), config);
    return json({
      success: true, orderId: prepared.orderId, expiresAt: prepared.metadata.expiresAt,
      callbackOrigin: config.origin, browserOrigin: config.origin,
      fields: paymentFields(prepared, config, body.device),
    });
  } catch (error) {
    if (error instanceof CheckoutError || error instanceof PaymentConfigError) {
      return json({ success: false, code: error.code, message: error.message }, error.status);
    }
    // Never log the request body, signed state, key values or raw payment fields.
    console.error("[susikok/inicis/checkout] CHECKOUT_INTERNAL_ERROR");
    return json({ success: false, code: "CHECKOUT_INTERNAL_ERROR", message: "결제 주문을 준비하지 못했습니다. 기존 주문 상태를 확인해 주세요." }, 500);
  }
}
