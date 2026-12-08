import { createHmac, timingSafeEqual } from "node:crypto";

export type IncomingPlatformAdminBridgeTokenPayload = {
  iss: "unikok";
  aud: "susikok";
  type: "platform_admin_bridge";
  iat: number;
  exp: number;
  sub: string;
  email: string;
  role: "platform_admin";
  full_name: string;
};

function getBridgeSecret() {
  const secret = process.env.UNIKOK_SUSIKOK_BRIDGE_SECRET?.trim();

  if (!secret) {
    throw new Error("UNIKOK_SUSIKOK_BRIDGE_SECRET가 설정되어 있어야 합니다.");
  }

  return secret;
}

function normalizeText(value: unknown) {
  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return "";
}

function normalizeEmail(value: unknown) {
  return normalizeText(value).toLowerCase();
}

function normalizeUnixTimestampSeconds(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.floor(value);
  }

  if (typeof value === "string") {
    const parsed = Number(value);

    if (Number.isFinite(parsed)) {
      return Math.floor(parsed);
    }
  }

  return null;
}

function encodeBase64Url(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function decodeBase64Url(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function sign(encodedPayload: string) {
  return createHmac("sha256", getBridgeSecret())
    .update(encodedPayload)
    .digest("base64url");
}

function isValidSignature(signature: string, expectedSignature: string) {
  const actualBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");

  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(actualBuffer, expectedBuffer);
}

function parseSignedToken(token: string) {
  const trimmed = normalizeText(token);

  if (!trimmed) {
    return null;
  }

  const [encodedPayload, signature] = trimmed.split(".");

  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = sign(encodedPayload);

  if (!isValidSignature(signature, expectedSignature)) {
    return null;
  }

  try {
    const rawPayload = decodeBase64Url(encodedPayload);
    return JSON.parse(rawPayload) as unknown;
  } catch {
    return null;
  }
}

function parseJsonObject(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

export function verifyIncomingPlatformAdminBridgeToken(token: string) {
  const payload = parseSignedToken(token);
  const row = parseJsonObject(payload);

  if (!row) {
    return null;
  }

  const iss = normalizeText(row.iss);
  const aud = normalizeText(row.aud);
  const type = normalizeText(row.type);
  const sub = normalizeText(row.sub);
  const email = normalizeEmail(row.email);
  const role = normalizeText(row.role);
  const fullName = normalizeText(row.full_name);
  const iat = normalizeUnixTimestampSeconds(row.iat);
  const exp = normalizeUnixTimestampSeconds(row.exp);
  const now = Math.floor(Date.now() / 1000);

  if (iss !== "unikok") {
    return null;
  }

  if (aud !== "susikok") {
    return null;
  }

  if (type !== "platform_admin_bridge") {
    return null;
  }

  if (role !== "platform_admin") {
    return null;
  }

  if (!sub || !email || !iat || !exp) {
    return null;
  }

  if (exp <= now) {
    return null;
  }

  return {
    iss: "unikok" as const,
    aud: "susikok" as const,
    type: "platform_admin_bridge" as const,
    iat,
    exp,
    sub,
    email,
    role: "platform_admin" as const,
    full_name: fullName || email,
  };
}
