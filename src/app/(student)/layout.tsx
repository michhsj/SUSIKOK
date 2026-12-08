import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import StudentMenuBar from "../../components/layout/StudentMenuBar";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getCurrentUserOrRedirect } from "@/lib/auth/getCurrentUser";

const UNIKOK_HOME_URL =
  process.env.NEXT_PUBLIC_UNIKOK_BASE_URL?.trim() || "http://localhost:3000";

function normalizeText(value: unknown) {
  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return "";
}

function getGradeLabel(value: string) {
  const normalized = normalizeText(value).toLowerCase();

  if (!normalized) {
    return "-";
  }

  if (normalized === "1" || normalized === "1학년") {
    return "1학년";
  }

  if (normalized === "2" || normalized === "2학년") {
    return "2학년";
  }

  if (normalized === "3" || normalized === "3학년") {
    return "3학년";
  }

  if (
    normalized === "4" ||
    normalized === "13" ||
    normalized === "n수생" ||
    normalized === "n수/기타" ||
    normalized === "n수"
  ) {
    return "N수/기타";
  }

  return normalizeText(value) || "-";
}

function getClassLabel(value: string) {
  const normalized = normalizeText(value);

  if (!normalized) {
    return "";
  }

  if (normalized.endsWith("반")) {
    return normalized;
  }

  return `${normalized}반`;
}

export default async function StudentLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUserOrRedirect();

  const displayName = normalizeText(user.full_name) || normalizeText(user.name) || "학생";
  const schoolName = normalizeText(user.schoolName) || "소속 학교";
  const gradeLabel = getGradeLabel(user.gradeLevel);
  const classLabel = getClassLabel(user.className);
  const studentMeta = [gradeLabel, classLabel].filter(Boolean).join(" · ");

  async function logoutAction() {
    "use server";

    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE_NAME);
    redirect("/");
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f7f9fc_0%,#eef3ff_50%,#f8fafc_100%)]">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href={UNIKOK_HOME_URL} className="flex items-center gap-3">
            <div className="flex h-10 items-center">
              <Image
                src="/logo/susikok-logo-v2.png"
                alt="수시KOK 로고"
                width={140}
                height={40}
                priority
                className="h-10 w-auto object-contain"
              />
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[11px] font-bold text-slate-500">
                학교
              </div>

              <div className="min-w-0 text-right">
                <p className="truncate text-sm font-extrabold text-slate-900">
                  {schoolName}
                </p>
                <p className="truncate text-xs font-semibold text-slate-500">
                  {studentMeta || "-"}
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm sm:flex">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">
                {displayName.slice(0, 1) || "학"}
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-slate-900">
                  {displayName}
                </p>
                <p className="truncate text-xs font-semibold text-slate-500">
                  {normalizeText(user.email) || "학생 계정"}
                </p>
              </div>
            </div>

            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
              >
                로그아웃
              </button>
            </form>
          </div>
        </div>
      </header>

      <StudentMenuBar />

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}
