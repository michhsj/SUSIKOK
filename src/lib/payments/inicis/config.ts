import "server-only";
import { Buffer } from "node:buffer";

/** Existing Susikok product/entitlement codes. No Jeongsikok DB models are used. */
export const PAYMENT_PRODUCT_CODE = "ANALYSIS_PASS_30D" as const;
export const PAYMENT_FEATURE_CODE = "ANALYSIS_30D" as const;
export const PAYMENT_PRICE_KRW = 33_000;
export const PAYMENT_DURATION_HOURS = 720;
export const PAYMENT_DURATION_MS = PAYMENT_DURATION_HOURS * 60 * 60 * 1000;
export const PAYMENT_ORDER_TTL_MS = 15 * 60 * 1000;
export const PAYMENT_GOODS_NAME = "수시콕 프리미엄 30일 이용권";
export const PAYMENT_SCRIPT_URL =
  "https://paypro.inicis.com/std/payment/js/INIPayPro_v2.js";

export type SusikokInicisConfig = {
  environment: "production";
  mid: string;
  hashKey: string;
  stateSecret: string;
  origin: string;
};

export class PaymentConfigError extends Error {
  readonly status = 503;
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = "PaymentConfigError";
  }
}

/**
 * Server-only, lazy config reader. Never import into a client component or log
 * its return value. Defining this module does not submit a payment or grant access.
 * The caller is responsible for returning only a safe error code/message.
 */
export function readSusikokInicisConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): SusikokInicisConfig {
  if (env.SUSIKOK_INICIS_ENV?.trim() !== "production") {
    throw new PaymentConfigError(
      "PAYMENT_PRODUCTION_REQUIRED",
      "운영 결제 환경 설정을 확인해 주세요.",
    );
  }

  const mid = env.SUSIKOK_INICIS_MID?.trim() ?? "";
  if (!/^[A-Za-z0-9]{10}$/.test(mid) || mid.toLowerCase() === "inipaytest") {
    throw new PaymentConfigError(
      "PAYMENT_MID_INVALID",
      "운영 상점 ID 설정을 확인해 주세요.",
    );
  }

  const hashKey = env.SUSIKOK_INICIS_HASH_KEY?.trim() ?? "";
  if (!hashKey || /\s/.test(hashKey)) {
    throw new PaymentConfigError(
      "PAYMENT_HASH_KEY_REQUIRED",
      "운영 상점의 결제 Hash Key 설정을 확인해 주세요.",
    );
  }

  const stateSecret = env.SUSIKOK_INICIS_STATE_SECRET ?? "";
  if (
    stateSecret !== stateSecret.trim() ||
    /[\r\n\u0000]/.test(stateSecret) ||
    Buffer.byteLength(stateSecret, "utf8") < 32
  ) {
    throw new PaymentConfigError(
      "PAYMENT_STATE_SECRET_REQUIRED",
      "결제 연결정보 서명키 설정을 확인해 주세요.",
    );
  }

  const rawOrigin = env.SUSIKOK_INICIS_ORIGIN?.trim() ?? "";
  let originUrl: URL;
  try {
    originUrl = new URL(rawOrigin);
  } catch {
    throw new PaymentConfigError(
      "PAYMENT_ORIGIN_INVALID",
      "수시콕 운영 결제 주소 설정을 확인해 주세요.",
    );
  }

  // This integration is for Susikok's production host, not a caller-supplied host.
  if (
    originUrl.origin !== "https://susikok.unikok.com" ||
    originUrl.pathname !== "/" ||
    originUrl.search !== "" ||
    originUrl.hash !== "" ||
    originUrl.username !== "" ||
    originUrl.password !== ""
  ) {
    throw new PaymentConfigError(
      "PAYMENT_ORIGIN_INVALID",
      "결제 주소는 수시콕의 공개 HTTPS 기본 주소여야 합니다.",
    );
  }

  return {
    environment: "production",
    mid,
    hashKey,
    stateSecret,
    origin: originUrl.origin,
  };
}
