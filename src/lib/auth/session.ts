import {
  STUDENT_BRIDGE_SESSION_COOKIE,
  STUDENT_BRIDGE_SESSION_MAX_AGE,
  createStudentBridgeSessionToken,
  verifyStudentBridgeSessionToken,
  type StudentBridgeIdentity,
} from "@/lib/auth/student-bridge-session";

export const SESSION_COOKIE_NAME = STUDENT_BRIDGE_SESSION_COOKIE;
export const SESSION_MAX_AGE = STUDENT_BRIDGE_SESSION_MAX_AGE;

export type SessionProfileOverrides = {
  email?: string | null;
  role?: string | null;

  name?: string | null;
  full_name?: string | null;
  fullName?: string | null;

  phone?: string | null;
  phone_number?: string | null;
  phoneNumber?: string | null;

  school_code?: string | null;
  schoolCode?: string | null;

  school_name?: string | null;
  schoolName?: string | null;

  region?: string | null;
  district?: string | null;

  grade_level?: string | null;
  gradeLevel?: string | null;

  grade_level_value?: string | number | null;
  gradeLevelValue?: string | number | null;

  class_name?: string | null;
  className?: string | null;

  student_number?: string | number | null;
  studentNumber?: string | number | null;
};

export type SessionPayload = {
  userId: string;
  sub: string;
  email: string;
  role: "student";

  name: string;
  fullName: string;
  full_name: string;

  phone: string;
  phoneNumber: string;
  phone_number: string;

  schoolCode: string;
  school_code: string;

  schoolName: string;
  school_name: string;

  region: string;
  district: string;

  gradeLevel: string;
  grade_level: string;

  gradeLevelValue: string | number | null;
  grade_level_value: string | number | null;

  className: string;
  class_name: string;

  studentNumber: string;
  student_number: string;

  source: "unikok";

  issuedAt: number;
  expiresAt: number;
  iat: number;
  exp: number;
};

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

function pickFirstText(...values: unknown[]) {
  for (const value of values) {
    const normalized = normalizeText(value);

    if (normalized) {
      return normalized;
    }
  }

  return "";
}

function buildBridgeIdentity(
  userId: string,
  profile: SessionProfileOverrides = {},
): StudentBridgeIdentity {
  const sub = normalizeText(userId);
  const email = normalizeEmail(profile.email);

  if (!sub) {
    throw new Error("브릿지 세션 생성에는 userId가 필요합니다.");
  }

  if (!email) {
    throw new Error(
      "브릿지 세션 생성에는 email이 필요합니다. 유니콕 학생 정보를 함께 전달해 주세요.",
    );
  }

  return {
    sub,
    email,
    role: "student",
    full_name: pickFirstText(profile.full_name, profile.fullName, profile.name),
    phone_number: pickFirstText(
      profile.phone_number,
      profile.phoneNumber,
      profile.phone,
    ),
    school_code: pickFirstText(profile.school_code, profile.schoolCode),
    school_name: pickFirstText(profile.school_name, profile.schoolName),
    region: pickFirstText(profile.region),
    district: pickFirstText(profile.district),
    grade_level: pickFirstText(profile.grade_level, profile.gradeLevel),
    grade_level_value: normalizeGradeLevelValue(
      profile.grade_level_value ?? profile.gradeLevelValue,
    ),
    class_name: pickFirstText(profile.class_name, profile.className),
    student_number: pickFirstText(
      profile.student_number,
      profile.studentNumber,
    ),
  };
}

export function createSessionToken(
  userId: string,
  profile: SessionProfileOverrides = {},
) {
  const identity = buildBridgeIdentity(userId, profile);
  return createStudentBridgeSessionToken(identity);
}

export function verifySessionToken(
  token: string | undefined | null,
): SessionPayload | null {
  const payload = verifyStudentBridgeSessionToken(token);

  if (!payload) {
    return null;
  }

  const fullName = normalizeText(payload.full_name);
  const phoneNumber = normalizeText(payload.phone_number);
  const schoolCode = normalizeText(payload.school_code);
  const schoolName = normalizeText(payload.school_name);
  const region = normalizeText(payload.region);
  const district = normalizeText(payload.district);
  const gradeLevel = normalizeText(payload.grade_level);
  const gradeLevelValue = normalizeGradeLevelValue(payload.grade_level_value);
  const className = normalizeText(payload.class_name);
  const studentNumber = normalizeText(payload.student_number);

  return {
    userId: payload.sub,
    sub: payload.sub,
    email: normalizeEmail(payload.email),
    role: "student",

    name: fullName,
    fullName,
    full_name: fullName,

    phone: phoneNumber,
    phoneNumber,
    phone_number: phoneNumber,

    schoolCode,
    school_code: schoolCode,

    schoolName,
    school_name: schoolName,

    region,
    district,

    gradeLevel,
    grade_level: gradeLevel,

    gradeLevelValue,
    grade_level_value: gradeLevelValue,

    className,
    class_name: className,

    studentNumber,
    student_number: studentNumber,

    source: "unikok",

    issuedAt: payload.iat * 1000,
    expiresAt: payload.exp * 1000,
    iat: payload.iat,
    exp: payload.exp,
  };
}
