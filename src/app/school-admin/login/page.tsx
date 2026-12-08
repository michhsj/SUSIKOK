//src/app/school-admin/login/page.tsx
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SCHOOL_ADMIN_SESSION_COOKIE,
  verifySchoolAdminSessionToken,
} from "@/lib/auth/admin-session";

function getSchoolAdminBridgeStartUrl() {
  const value = process.env.UNIKOK_SCHOOL_ADMIN_BRIDGE_START_URL?.trim();

  if (!value) {
    throw new Error(
      "UNIKOK_SCHOOL_ADMIN_BRIDGE_START_URL가 설정되어 있어야 합니다.",
    );
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error(
      "UNIKOK_SCHOOL_ADMIN_BRIDGE_START_URL는 올바른 http/https URL이어야 합니다.",
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      "UNIKOK_SCHOOL_ADMIN_BRIDGE_START_URL는 올바른 http/https URL이어야 합니다.",
    );
  }

  return url.toString();
}

export default async function SchoolAdminLoginPage() {
  const cookieStore = await cookies();
  const schoolAdminToken = cookieStore.get(SCHOOL_ADMIN_SESSION_COOKIE)?.value;
  const schoolAdminSession = schoolAdminToken
    ? verifySchoolAdminSessionToken(schoolAdminToken)
    : null;

  if (schoolAdminSession) {
    redirect("/school-admin");
  }

  redirect(getSchoolAdminBridgeStartUrl());
}
