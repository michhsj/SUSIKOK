import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  STUDENT_BRIDGE_SESSION_COOKIE,
  verifyStudentBridgeSessionToken,
} from "@/lib/auth/student-bridge-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StudentSessionUser = {
  id: string;
  email: string | null;
  role: string | null;
  full_name: string | null;
  phone_number: string | null;
  school_code: string | null;
  school_name: string | null;
  region: string | null;
  district: string | null;
  grade_level: string | null;
  grade_level_value: number | string | null;
  class_name: string | null;
  student_number: string | null;
};

type StudentSessionSuccessResponse = {
  success: true;
  authenticated: true;
  message: string;
  user: StudentSessionUser;
};

type StudentSessionErrorResponse = {
  success: false;
  authenticated: false;
  message: string;
};

function normalizeText(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return null;
}

function normalizeGradeLevelValue(value: unknown): number | string | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  return null;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toStudentSessionUser(payload: unknown): StudentSessionUser | null {
  if (!isObjectRecord(payload)) {
    return null;
  }

  const id = normalizeText(payload.sub);
  if (!id) {
    return null;
  }

  return {
    id,
    email: normalizeText(payload.email),
    role: normalizeText(payload.role),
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

function jsonNoStore(
  body: StudentSessionSuccessResponse | StudentSessionErrorResponse,
  status: number,
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get(STUDENT_BRIDGE_SESSION_COOKIE)?.value;

    if (!sessionToken) {
      return jsonNoStore(
        {
          success: false,
          authenticated: false,
          message: "학생 브릿지 세션이 없습니다.",
        },
        401,
      );
    }

    const sessionPayload = verifyStudentBridgeSessionToken(sessionToken);

    if (!sessionPayload) {
      return jsonNoStore(
        {
          success: false,
          authenticated: false,
          message: "학생 브릿지 세션이 유효하지 않습니다.",
        },
        401,
      );
    }

    const user = toStudentSessionUser(sessionPayload);

    if (!user) {
      return jsonNoStore(
        {
          success: false,
          authenticated: false,
          message: "학생 세션 정보가 올바르지 않습니다.",
        },
        401,
      );
    }

    return jsonNoStore(
      {
        success: true,
        authenticated: true,
        message: "현재 로그인한 학생 정보를 확인했습니다.",
        user,
      },
      200,
    );
  } catch (error) {
    console.error("[API] /api/auth/student-session 오류:", error);

    return jsonNoStore(
      {
        success: false,
        authenticated: false,
        message: "학생 세션 정보를 불러오는 중 오류가 발생했습니다.",
      },
      500,
    );
  }
}
