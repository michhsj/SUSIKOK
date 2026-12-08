import { redirect } from "next/navigation";

function getUnikokStudentLoginUrl() {
  const loginUrl = process.env.UNIKOK_STUDENT_LOGIN_URL?.trim();

  if (!loginUrl) {
    throw new Error("UNIKOK_STUDENT_LOGIN_URL이 설정되어 있어야 합니다.");
  }

  return loginUrl;
}

export default function LoginPage() {
  redirect(getUnikokStudentLoginUrl());
}
