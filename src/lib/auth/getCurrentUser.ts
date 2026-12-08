import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";

export type CurrentUser = {
  id: string;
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

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(sessionToken);

  if (!session) {
    return null;
  }

  const fullName = normalizeText(session.full_name);
  const phoneNumber = normalizeText(session.phoneNumber || session.phone_number);
  const schoolCode = normalizeText(session.schoolCode || session.school_code);
  const schoolName = normalizeText(session.schoolName || session.school_name);
  const region = normalizeText(session.region);
  const district = normalizeText(session.district);
  const gradeLevel = normalizeText(session.gradeLevel || session.grade_level);
  const gradeLevelValue = normalizeGradeLevelValue(
    session.gradeLevelValue ?? session.grade_level_value,
  );
  const className = normalizeText(session.className || session.class_name);
  const studentNumber = normalizeText(
    session.studentNumber || session.student_number,
  );

  return {
    id: session.userId,
    userId: session.userId,
    sub: session.sub,
    email: normalizeEmail(session.email),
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

    issuedAt: session.issuedAt,
    expiresAt: session.expiresAt,
    iat: session.iat,
    exp: session.exp,
  };
}

export async function getCurrentUserOrRedirect(): Promise<CurrentUser> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}
