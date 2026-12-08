//src/app/teacher-admin/login/page.tsx
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  TEACHER_SESSION_COOKIE,
  verifyTeacherSessionToken,
} from "@/lib/auth/admin-session";

function getTeacherBridgeStartUrl() {
  const value = process.env.UNIKOK_TEACHER_BRIDGE_START_URL?.trim();

  if (!value) {
    throw new Error("UNIKOK_TEACHER_BRIDGE_START_URL가 설정되어 있어야 합니다.");
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error(
      "UNIKOK_TEACHER_BRIDGE_START_URL는 올바른 http/https URL이어야 합니다.",
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      "UNIKOK_TEACHER_BRIDGE_START_URL는 올바른 http/https URL이어야 합니다.",
    );
  }

  return url.toString();
}

export default async function TeacherAdminLoginPage() {
  const cookieStore = await cookies();
  const teacherToken = cookieStore.get(TEACHER_SESSION_COOKIE)?.value;
  const teacherSession = teacherToken
    ? verifyTeacherSessionToken(teacherToken)
    : null;

  if (teacherSession) {
    redirect("/teacher-admin");
  }

  redirect(getTeacherBridgeStartUrl());
}
