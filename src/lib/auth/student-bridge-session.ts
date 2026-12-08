import { createHmac, timingSafeEqual } from "node:crypto";

export const STUDENT_BRIDGE_SESSION_COOKIE = "susikok_student_bridge_session";
export const STUDENT_BRIDGE_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7일

export type StudentBridgeIdentity = {
  sub: string;
  email: string;
  role: "student";
  full_name: string;
  phone_number: string;
  school_code: string;
  school_name: string;
  region: string;
  district: string;
  grade_level: string;
  grade_level_value: string | number | null;
  class_name: string;
  student_number: string;
};

export type IncomingStudentBridgeTokenPayload = StudentBridgeIdentity & {
  iss: "unikok";
  aud: "susikok";
  type: "student_bridge";
  iat: number;
  exp: number;
};

export type StudentBridgeSessionPayload = StudentBridgeIdentity & {
  source: "unikok";
  iat: number;
  exp: number;
};

function getBridgeSecret() {
  const secret = process.env.UNIKOK_SUSIKOK_BRIDGE_SECRET?.trim();

  if (!secret) {
    throw new Error("UNIKOK_SUSIKOK_BRIDGE_SECRET가 설정되어 있어야 합니다.");
  }

  return secret;
}

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET?.trim();

  if (!secret) {
    throw new Error("AUTH_SECRET가 설정되어 있어야 합니다.");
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

function normalizeGradeLevelValue(value: unknown): string | number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    if (!trimmed) {
      return null;
    }

    return trimmed;
  }

  return null;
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

function sign(encodedPayload: string, secret: string) {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

function isValidSignature(
  encodedPayload: string,
  signature: string,
  secret: string,
) {
  const expected = sign(encodedPayload, secret);

  try {
    return timingSafeEqual(
      Buffer.from(signature, "utf8"),
      Buffer.from(expected, "utf8"),
    );
  } catch {
    return false;
  }
}

function createSignedToken(payload: object, secret: string) {
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = sign(encodedPayload, secret);

  return `${encodedPayload}.${signature}`;
}

function parseSignedToken(token: string | null | undefined, secret: string) {
  if (!token) {
    return null;
  }

  const parts = token.split(".");

  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, signature] = parts;

  if (!encodedPayload || !signature) {
    return null;
  }

  if (!isValidSignature(encodedPayload, signature, secret)) {
    return null;
  }

  try {
    return decodeBase64Url(encodedPayload);
  } catch {
    return null;
  }
}

function parseJsonObject(value: string) {
  try {
    const parsed = JSON.parse(value);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function normalizeIdentityFields(
  payload: Record<string, unknown>,
): StudentBridgeIdentity | null {
  const sub = normalizeText(payload.sub);
  const email = normalizeEmail(payload.email);
  const role = normalizeText(payload.role).toLowerCase();

  if (!sub || !email || role !== "student") {
    return null;
  }

  return {
    sub,
    email,
    role: "student",
    full_name: normalizeText(payload.full_name),
    phone_number: normalizeText(payload.phone_number),
    school_code: normalizeText(payload.school_code),
    school_name: normalizeText(payload.school_name),
    region: normalizeText(payload.region),
    district: normalizeText(payload.district),
    grade_level: normalizeText(payload.grade_level),
    grade_level_value: normalizeGradeLevelValue(payload.grade_level_value),
    class_name: normalizeText(payload.class_name),
    student_number: normalizeText(payload.student_number),
  };
}

export function verifyIncomingStudentBridgeToken(
  token: string | null | undefined,
): IncomingStudentBridgeTokenPayload | null {
  const raw = parseSignedToken(token, getBridgeSecret());

  if (!raw) {
    return null;
  }

  const parsed = parseJsonObject(raw);

  if (!parsed) {
    return null;
  }

  const iss = normalizeText(parsed.iss);
  const aud = normalizeText(parsed.aud);
  const type = normalizeText(parsed.type);
  const iat = normalizeUnixTimestampSeconds(parsed.iat);
  const exp = normalizeUnixTimestampSeconds(parsed.exp);
  const identity = normalizeIdentityFields(parsed);

  if (!identity) {
    return null;
  }

  if (iss !== "unikok") {
    return null;
  }

  if (aud !== "susikok") {
    return null;
  }

  if (type !== "student_bridge") {
    return null;
  }

  if (!iat || !exp) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);

  if (exp <= now) {
    return null;
  }

  return {
    iss: "unikok",
    aud: "susikok",
    type: "student_bridge",
    iat,
    exp,
    ...identity,
  };
}

export function createStudentBridgeSessionToken(
  identity: StudentBridgeIdentity,
) {
  const now = Math.floor(Date.now() / 1000);

  const payload: StudentBridgeSessionPayload = {
    sub: normalizeText(identity.sub),
    email: normalizeEmail(identity.email),
    role: "student",
    full_name: normalizeText(identity.full_name),
    phone_number: normalizeText(identity.phone_number),
    school_code: normalizeText(identity.school_code),
    school_name: normalizeText(identity.school_name),
    region: normalizeText(identity.region),
    district: normalizeText(identity.district),
    grade_level: normalizeText(identity.grade_level),
    grade_level_value: normalizeGradeLevelValue(identity.grade_level_value),
    class_name: normalizeText(identity.class_name),
    student_number: normalizeText(identity.student_number),
    source: "unikok",
    iat: now,
    exp: now + STUDENT_BRIDGE_SESSION_MAX_AGE,
  };

  if (!payload.sub || !payload.email) {
    throw new Error("브릿지 세션 생성에 필요한 학생 식별 정보가 없습니다.");
  }

  return createSignedToken(payload, getAuthSecret());
}

export function verifyStudentBridgeSessionToken(
  token: string | null | undefined,
): StudentBridgeSessionPayload | null {
  const raw = parseSignedToken(token, getAuthSecret());

  if (!raw) {
    return null;
  }

  const parsed = parseJsonObject(raw);

  if (!parsed) {
    return null;
  }

  const source = normalizeText(parsed.source);
  const iat = normalizeUnixTimestampSeconds(parsed.iat);
  const exp = normalizeUnixTimestampSeconds(parsed.exp);
  const identity = normalizeIdentityFields(parsed);

  if (!identity) {
    return null;
  }

  if (source !== "unikok") {
    return null;
  }

  if (!iat || !exp) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);

  if (exp <= now) {
    return null;
  }

  return {
    ...identity,
    source: "unikok",
    iat,
    exp,
  };
}
