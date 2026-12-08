import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE,
  createAdminSessionToken,
} from "@/lib/auth/admin-session";
import { verifyIncomingPlatformAdminBridgeToken } from "@/lib/auth/admin-bridge-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_NEXT_PATH = "/admin";
const LOGIN_PATH = "/admin/login";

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

function normalizeInternalNextPath(value: string | null) {
  const nextPath = normalizeText(value);

  if (!nextPath.startsWith("/")) {
    return DEFAULT_NEXT_PATH;
  }

  if (nextPath.startsWith("//")) {
    return DEFAULT_NEXT_PATH;
  }

  return nextPath;
}

function buildLoginRedirect(request: NextRequest) {
  return new URL(LOGIN_PATH, request.url);
}

function createNoStoreRedirect(url: URL) {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function createLoginRedirectResponse(request: NextRequest) {
  const response = createNoStoreRedirect(buildLoginRedirect(request));

  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return response;
}

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token");
    const safeNextPath = normalizeInternalNextPath(
      request.nextUrl.searchParams.get("next"),
    );

    if (!token) {
      return createLoginRedirectResponse(request);
    }

    const verifiedPayload = verifyIncomingPlatformAdminBridgeToken(token);

    if (!verifiedPayload) {
      return createLoginRedirectResponse(request);
    }

    const allowedAdminEmail = normalizeEmail(process.env.ADMIN_LOGIN_EMAIL);

    if (
      allowedAdminEmail &&
      normalizeEmail(verifiedPayload.email) !== allowedAdminEmail
    ) {
      return createLoginRedirectResponse(request);
    }

    const sessionToken = createAdminSessionToken(
      normalizeEmail(verifiedPayload.email) || verifiedPayload.sub,
    );

    const redirectUrl = new URL(safeNextPath, request.url);
    const response = createNoStoreRedirect(redirectUrl);

    response.cookies.set(ADMIN_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ADMIN_SESSION_MAX_AGE,
    });

    return response;
  } catch (error) {
    console.error("[admin-bridge-login] unexpected error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "관리자 브릿지 로그인 처리 중 오류가 발생했습니다.",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}
