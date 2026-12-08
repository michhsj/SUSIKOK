import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

function getUnikokStudentSignupUrl() {
  const signupUrl = process.env.UNIKOK_STUDENT_SIGNUP_URL?.trim();

  if (!signupUrl) {
    throw new Error("UNIKOK_STUDENT_SIGNUP_URL이 설정되어 있어야 합니다.");
  }

  return signupUrl;
}

export default function SignupPage() {
  redirect(getUnikokStudentSignupUrl());
}
