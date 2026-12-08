import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { db } from "@/lib/db";
import {
  STUDENT_BRIDGE_SESSION_COOKIE,
  STUDENT_BRIDGE_SESSION_MAX_AGE,
  createStudentBridgeSessionToken,
  verifyIncomingStudentBridgeToken,
} from "@/lib/auth/student-bridge-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_NEXT_PATH = "/dashboard";
const LOGIN_PATH = "/login";

type VerifiedBridgePayload = NonNullable<
  ReturnType<typeof verifyIncomingStudentBridgeToken>
>;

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

function normalizeNumberLike(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed;
  }

  return "";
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

function normalizeLocalGradeLevel(
  gradeLevelValue: unknown,
  gradeLevelLabel: unknown,
): number | null {
  const rawValue = normalizeText(gradeLevelValue);
  const rawLabel = normalizeText(gradeLevelLabel).toLowerCase();

  const candidates = [rawValue, rawLabel].filter(Boolean);

  for (const candidate of candidates) {
    if (candidate === "1" || candidate === "1학년") {
      return 1;
    }

    if (candidate === "2" || candidate === "2학년") {
      return 2;
    }

    if (candidate === "3" || candidate === "3학년") {
      return 3;
    }

    if (
      candidate === "4" ||
      candidate === "13" ||
      candidate === "n수생" ||
      candidate === "n수" ||
      candidate === "n수/기타"
    ) {
      return 4;
    }
  }

  return null;
}

function buildLocalGradeLevelLabel(
  gradeLevel: number | null,
  fallbackLabel: unknown,
) {
  if (gradeLevel === 1) return "1학년";
  if (gradeLevel === 2) return "2학년";
  if (gradeLevel === 3) return "3학년";
  if (gradeLevel === 4) return "N수/기타";

  return normalizeText(fallbackLabel);
}

function createBridgeOnlyPasswordHash(seed: string) {
  return `bridge-only$${createHash("sha256")
    .update(`susikok-bridge-only:${seed}`)
    .digest("hex")}`;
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
  response.cookies.set(STUDENT_BRIDGE_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return response;
}

async function upsertSchoolFromBridge(payload: VerifiedBridgePayload) {
  const schoolCode = normalizeText(payload.school_code);

  if (!schoolCode) {
    return null;
  }

  const schoolName = normalizeText(payload.school_name) || "미확인";
  const sido = normalizeText(payload.region) || "미확인";
  const sigungu = normalizeText(payload.district) || "미확인";

  const existingSchool = await db.school.findFirst({
    where: { schoolCode },
    select: {
      id: true,
      schoolCode: true,
      schoolName: true,
      sido: true,
      sigungu: true,
    },
  });

  if (!existingSchool) {
    return db.school.create({
      data: {
        schoolCode,
        schoolName,
        sido,
        sigungu,
        isActive: true,
      },
      select: {
        id: true,
        schoolCode: true,
        schoolName: true,
        sido: true,
        sigungu: true,
      },
    });
  }

  const updateData: {
    schoolName?: string;
    sido?: string;
    sigungu?: string;
  } = {};

  if (schoolName && existingSchool.schoolName !== schoolName) {
    updateData.schoolName = schoolName;
  }

  if (sido && existingSchool.sido !== sido) {
    updateData.sido = sido;
  }

  if (sigungu && existingSchool.sigungu !== sigungu) {
    updateData.sigungu = sigungu;
  }

  if (Object.keys(updateData).length === 0) {
    return existingSchool;
  }

  return db.school.update({
    where: { id: existingSchool.id },
    data: updateData,
    select: {
      id: true,
      schoolCode: true,
      schoolName: true,
      sido: true,
      sigungu: true,
    },
  });
}

async function upsertStudentUserFromBridge(
  payload: VerifiedBridgePayload,
  schoolId: string | null,
) {
  const email = normalizeEmail(payload.email);

  if (!email) {
    throw new Error("브릿지 로그인에 사용할 이메일 정보가 없습니다.");
  }

  const fullName =
    normalizeText(payload.full_name) || email.split("@")[0] || "유니콕 학생";

  const localGradeLevel = normalizeLocalGradeLevel(
    payload.grade_level_value,
    payload.grade_level,
  );

  const existingUser = await db.user.findFirst({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      schoolId: true,
      gradeLevel: true,
    },
  });

  if (!existingUser) {
    return db.user.create({
      data: {
        email,
        name: fullName,
        role: UserRole.STUDENT,
        isActive: true,
        passwordHash: createBridgeOnlyPasswordHash(
          normalizeText(payload.sub) || email || Date.now().toString(),
        ),
        schoolId,
        gradeLevel: localGradeLevel,
        lastLoginAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        schoolId: true,
        gradeLevel: true,
      },
    });
  }

  if (existingUser.role !== UserRole.STUDENT) {
    throw new Error("기존 계정의 role이 STUDENT가 아닙니다.");
  }

  if (existingUser.isActive === false) {
    throw new Error("비활성화된 수시콕 학생 계정입니다.");
  }

  const updateData: {
    name?: string;
    schoolId?: string | null;
    gradeLevel?: number | null;
    lastLoginAt: Date;
  } = {
    lastLoginAt: new Date(),
  };

  if (fullName && existingUser.name !== fullName) {
    updateData.name = fullName;
  }

  if ((existingUser.schoolId ?? null) !== schoolId) {
    updateData.schoolId = schoolId;
  }

  if ((existingUser.gradeLevel ?? null) !== (localGradeLevel ?? null)) {
    updateData.gradeLevel = localGradeLevel;
  }

  return db.user.update({
    where: { id: existingUser.id },
    data: updateData,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      schoolId: true,
      gradeLevel: true,
    },
  });
}

function buildSessionIdentity(
  connectedUser: {
    id: string;
    email: string;
    name: string | null;
    gradeLevel: number | null;
  },
  connectedSchool:
    | {
        schoolCode: string;
        schoolName: string;
        sido: string | null;
        sigungu: string | null;
      }
    | null
    | undefined,
  verifiedPayload: VerifiedBridgePayload,
) {
  const localGradeLevel =
    connectedUser.gradeLevel ??
    normalizeLocalGradeLevel(
      verifiedPayload.grade_level_value,
      verifiedPayload.grade_level,
    ) ??
    null;

  return {
    sub: connectedUser.id,
    email: normalizeEmail(connectedUser.email),
    role: "student" as const,
    full_name:
      normalizeText(connectedUser.name) ||
      normalizeText(verifiedPayload.full_name),
    phone_number: normalizeText(verifiedPayload.phone_number),
    school_code:
      normalizeText(connectedSchool?.schoolCode) ||
      normalizeText(verifiedPayload.school_code),
    school_name:
      normalizeText(connectedSchool?.schoolName) ||
      normalizeText(verifiedPayload.school_name),
    region:
      normalizeText(connectedSchool?.sido) ||
      normalizeText(verifiedPayload.region),
    district:
      normalizeText(connectedSchool?.sigungu) ||
      normalizeText(verifiedPayload.district),
    grade_level:
      buildLocalGradeLevelLabel(localGradeLevel, verifiedPayload.grade_level) ||
      normalizeText(verifiedPayload.grade_level),
    grade_level_value:
      localGradeLevel ??
      (typeof verifiedPayload.grade_level_value === "number" ||
      typeof verifiedPayload.grade_level_value === "string"
        ? verifiedPayload.grade_level_value
        : null),
    class_name: normalizeText(verifiedPayload.class_name),
    student_number: normalizeNumberLike(verifiedPayload.student_number),
  };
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

    const verifiedPayload = verifyIncomingStudentBridgeToken(token);

    if (!verifiedPayload) {
      return createLoginRedirectResponse(request);
    }

    const connectedSchool = await upsertSchoolFromBridge(verifiedPayload);
    const connectedUser = await upsertStudentUserFromBridge(
      verifiedPayload,
      connectedSchool?.id ?? null,
    );

    const sessionToken = createStudentBridgeSessionToken(
      buildSessionIdentity(connectedUser, connectedSchool, verifiedPayload),
    );

    const redirectUrl = new URL(safeNextPath, request.url);
    const response = createNoStoreRedirect(redirectUrl);

    response.cookies.set(STUDENT_BRIDGE_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: STUDENT_BRIDGE_SESSION_MAX_AGE,
    });

    return response;
  } catch (error) {
    console.error("[bridge-login] unexpected error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "브릿지 로그인 처리 중 오류가 발생했습니다.",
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
