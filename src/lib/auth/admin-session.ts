// [수시콕] src/lib/auth/admin-session.ts
import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "susikok_admin_session";
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7일
export const TEACHER_SESSION_COOKIE = "susikok_teacher_session";
export const TEACHER_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7일
export const SCHOOL_ADMIN_SESSION_COOKIE = "susikok_school_admin_session";
export const SCHOOL_ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7일

export type AdminSessionPayload = { sub: string; role: "ADMIN"; exp: number };
export type TeacherIdentity = {
  email?: string;
  fullName?: string;
  schoolCode?: string;
  schoolName?: string;
};
export type TeacherSessionPayload = {
  sub: string;
  role: "TEACHER";
  exp: number;
} & TeacherIdentity;
export type SchoolAdminIdentity = {
  email?: string;
  fullName?: string;
  schoolCode?: string;
  schoolName?: string;
};
export type SchoolAdminSessionPayload = {
  sub: string;
  role: "SCHOOL_ADMIN";
  exp: number;
} & SchoolAdminIdentity;

function getSecret() {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret) throw new Error("AUTH_SECRET가 설정되어 있어야 합니다.");
  return secret;
}
function encodeBase64Url(value: string) {
  return Buffer.from(value, "utf-8").toString("base64url");
}
function decodeBase64Url(value: string) {
  return Buffer.from(value, "base64url").toString("utf-8");
}
function sign(value: string) {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}
function isValidSignature(encodedPayload: string, signature: string) {
  const expectedSignature = sign(encodedPayload);
  const actualBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");
  if (actualBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actualBuffer, expectedBuffer);
}

export function createAdminSessionToken(adminId: string) {
  const payload: AdminSessionPayload = {
    sub: adminId, role: "ADMIN",
    exp: Math.floor(Date.now() / 1000) + ADMIN_SESSION_MAX_AGE,
  };
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = sign(encodedPayload);
  return `${encodedPayload}.${signature}`;
}
export function verifyAdminSessionToken(token: string | null | undefined): AdminSessionPayload | null {
  try {
    if (!token) return null;
    const [encodedPayload, signature] = token.split(".");
    if (!encodedPayload || !signature) return null;
    if (!isValidSignature(encodedPayload, signature)) return null;
    const payload = JSON.parse(decodeBase64Url(encodedPayload)) as AdminSessionPayload;
    if (!payload?.sub || payload.role !== "ADMIN" || !payload?.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}

// 검증된 브리지 표시 정보만 저장하며 기존 한 인자 호출도 지원합니다.
export function createTeacherSessionToken(
  teacherId: string,
  identity: TeacherIdentity = {},
) {
  const payload: TeacherSessionPayload = {
    sub: teacherId,
    role: "TEACHER",
    exp: Math.floor(Date.now() / 1000) + TEACHER_SESSION_MAX_AGE,
    email: identityText(identity.email)?.toLowerCase(),
    fullName: identityText(identity.fullName),
    schoolCode: identityText(identity.schoolCode),
    schoolName: identityText(identity.schoolName),
  };
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = sign(encodedPayload);
  return `${encodedPayload}.${signature}`;
}
export function verifyTeacherSessionToken(
  token: string | null | undefined,
): TeacherSessionPayload | null {
  try {
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encodedPayload, signature] = parts;
    if (!encodedPayload || !signature) return null;
    if (!isValidSignature(encodedPayload, signature)) return null;
    const payload = JSON.parse(decodeBase64Url(encodedPayload)) as TeacherSessionPayload;
    if (typeof payload?.sub !== "string" || !payload.sub || payload.role !== "TEACHER") return null;
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return {
      sub: payload.sub, role: "TEACHER", exp: payload.exp,
      email: identityText(payload.email)?.toLowerCase(),
      fullName: identityText(payload.fullName),
      schoolCode: identityText(payload.schoolCode),
      schoolName: identityText(payload.schoolName),
    };
  } catch { return null; }
}

function identityText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
// 기존 한 인자 호출도 유지하며 검증된 학교관리자 표시 정보만 추가합니다.
export function createSchoolAdminSessionToken(
  schoolAdminId: string,
  identity: SchoolAdminIdentity = {},
) {
  const payload: SchoolAdminSessionPayload = {
    sub: schoolAdminId,
    role: "SCHOOL_ADMIN",
    exp: Math.floor(Date.now() / 1000) + SCHOOL_ADMIN_SESSION_MAX_AGE,
    email: identityText(identity.email)?.toLowerCase(),
    fullName: identityText(identity.fullName),
    schoolCode: identityText(identity.schoolCode),
    schoolName: identityText(identity.schoolName),
  };
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = sign(encodedPayload);
  return `${encodedPayload}.${signature}`;
}
export function verifySchoolAdminSessionToken(
  token: string | null | undefined,
): SchoolAdminSessionPayload | null {
  try {
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encodedPayload, signature] = parts;
    if (!encodedPayload || !signature) return null;
    if (!isValidSignature(encodedPayload, signature)) return null;
    const payload = JSON.parse(decodeBase64Url(encodedPayload)) as SchoolAdminSessionPayload;
    if (typeof payload?.sub !== "string" || !payload.sub || payload.role !== "SCHOOL_ADMIN") return null;
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return {
      sub: payload.sub, role: "SCHOOL_ADMIN", exp: payload.exp,
      email: identityText(payload.email)?.toLowerCase(),
      fullName: identityText(payload.fullName),
      schoolCode: identityText(payload.schoolCode),
      schoolName: identityText(payload.schoolName),
    };
  } catch { return null; }
}
