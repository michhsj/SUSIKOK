// [수시콕] src/app/api/auth/school-bridge-login/route.ts
import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createSchoolAdminSessionToken,
  SCHOOL_ADMIN_SESSION_COOKIE,
  SCHOOL_ADMIN_SESSION_MAX_AGE,
} from "@/lib/auth/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const DEFAULT_NEXT_PATH = "/school-admin";
const LOGIN_PATH = "/school-admin/login";

type SchoolBridgeTokenPayload = {
  iss: "unikok";
  aud: "susikok";
  type: "school_admin_bridge";
  iat: number;
  exp: number;
  sub: string;
  email: string;
  role: "school_admin";
  full_name: string;
  school_name?: string;
  school_code?: string;
};
function normalizeText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
function normalizeEmail(value: unknown): string | null {
  const normalized = normalizeText(value);
  return normalized ? normalized.toLowerCase() : null;
}
function normalizeUnixTimestampSeconds(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.floor(value);
  if (typeof value === "string") {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return Math.floor(parsed);
  }
  return null;
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function normalizeInternalNextPath(rawNext: string | null) {
  const path = rawNext?.trim();
  if (!path || !path.startsWith("/") || path.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(path)) return DEFAULT_NEXT_PATH;
  try {
    if (new URL(path, "http://susikok.invalid").origin !== "http://susikok.invalid") return DEFAULT_NEXT_PATH;
    return path;
  } catch { return DEFAULT_NEXT_PATH; }
}
function getBridgeSecret() {
  const secret = process.env.UNIKOK_SUSIKOK_BRIDGE_SECRET?.trim();
  if (!secret) throw new Error("UNIKOK_SUSIKOK_BRIDGE_SECRET가 설정되어 있어야 합니다.");
  return secret;
}
function sign(value: string) {
  return createHmac("sha256", getBridgeSecret()).update(value).digest("base64url");
}
function isValidSignature(encodedPayload: string, signature: string) {
  const actual = Buffer.from(signature, "utf8");
  const expected = Buffer.from(sign(encodedPayload), "utf8");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
function normalizeSchoolBridgePayload(payload: Record<string, unknown>): SchoolBridgeTokenPayload | null {
  const iss = normalizeText(payload.iss);
  const aud = normalizeText(payload.aud);
  const type = normalizeText(payload.type);
  const sub = normalizeText(payload.sub);
  const email = normalizeEmail(payload.email);
  const role = normalizeText(payload.role);
  const fullName = normalizeText(payload.full_name);
  const iat = normalizeUnixTimestampSeconds(payload.iat);
  const exp = normalizeUnixTimestampSeconds(payload.exp);
  if (iss !== "unikok" || aud !== "susikok" || type !== "school_admin_bridge" || role !== "school_admin" || !sub || !email || !fullName || iat === null || exp === null) return null;
  return {
    iss: "unikok", aud: "susikok", type: "school_admin_bridge",
    iat, exp, sub, email, role: "school_admin", full_name: fullName,
    // 쿼리 파라미터가 아니라 서명 검증된 payload에서만 가져옵니다.
    school_name: normalizeText(payload.school_name) ?? undefined,
    school_code: normalizeText(payload.school_code) ?? undefined,
  };
}
function verifyIncomingSchoolBridgeToken(token: string | null): SchoolBridgeTokenPayload | null {
  try {
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, signature] = parts;
    if (!body || !signature || !isValidSignature(body, signature)) return null;
    const parsed: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf-8"));
    if (!isRecord(parsed)) return null;
    const normalized = normalizeSchoolBridgePayload(parsed);
    if (!normalized || normalized.exp <= Math.floor(Date.now() / 1000)) return null;
    return normalized;
  } catch { return null; }
}
function createNoStoreRedirect(url: string | URL) {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  return response;
}
function createLoginRedirectResponse(request: NextRequest, nextPath: string, reason: "unauthenticated" | "forbidden") {
  const url = new URL(LOGIN_PATH, request.url);
  url.searchParams.set("next", nextPath);
  url.searchParams.set("reason", reason);
  const response = createNoStoreRedirect(url);
  response.cookies.set(SCHOOL_ADMIN_SESSION_COOKIE, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 0,
  });
  return response;
}
export async function GET(request: NextRequest) {
  try {
    const nextPath = normalizeInternalNextPath(request.nextUrl.searchParams.get("next"));
    const token = request.nextUrl.searchParams.get("token");
    if (!token) return createLoginRedirectResponse(request, nextPath, "unauthenticated");
    const payload = verifyIncomingSchoolBridgeToken(token);
    if (!payload) return createLoginRedirectResponse(request, nextPath, "forbidden");
    const sessionToken = createSchoolAdminSessionToken(payload.sub, {
      email: payload.email,
      fullName: payload.full_name,
      schoolCode: payload.school_code,
      schoolName: payload.school_name,
    });
    const response = createNoStoreRedirect(new URL(nextPath, request.url));
    response.cookies.set(SCHOOL_ADMIN_SESSION_COOKIE, sessionToken, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", path: "/", maxAge: SCHOOL_ADMIN_SESSION_MAX_AGE,
    });
    return response;
  } catch (error) {
    console.error("[school-bridge-login] GET error:", { name: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ success: false, message: "학교(센터) 관리자 브릿지 로그인 처리 중 오류가 발생했습니다." }, {
      status: 500, headers: { "Cache-Control": "no-store", Pragma: "no-cache", Expires: "0" },
    });
  }
}
