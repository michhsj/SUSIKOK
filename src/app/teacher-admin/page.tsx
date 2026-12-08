// [수시콕] src/app/teacher-admin/page.tsx
import { cookies } from "next/headers";
import { Suspense } from "react";
import { connection } from "next/server";
import Image from "next/image";
import TeacherRoster from "./_components/TeacherRoster";
import styles from "./teacher-admin.module.css";
import { loadTeacherContext, TeacherStudentError, type TeacherContext } from "@/lib/teacher-student-access";
import { redirect } from "next/navigation";
import {
  TEACHER_SESSION_COOKIE,
  verifyTeacherSessionToken,
} from "@/lib/auth/admin-session";

const SUSIKOK_LOGO = "/logo/susikok-logo-v2.png";

function getTeacherBridgeStartUrl() {
  const value = process.env.UNIKOK_TEACHER_BRIDGE_START_URL?.trim();

  if (!value) {
    throw new Error(
      "UNIKOK_TEACHER_BRIDGE_START_URL가 설정되어 있어야 합니다.",
    );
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

type PageParams = { grade?: string | string[]; class?: string | string[] };
type PageProps = { searchParams?: Promise<PageParams> };
async function TeacherAdminGate({ searchParams }: PageProps) {
  await connection();
  const params = await Promise.resolve(searchParams);
  const initialGrade = typeof params?.grade === "string" ? params.grade : "";
  const initialClass = typeof params?.class === "string" ? params.class : "";
  const cookieStore = await cookies();
  const teacherToken = cookieStore.get(TEACHER_SESSION_COOKIE)?.value;
  const teacherSession = teacherToken
    ? verifyTeacherSessionToken(teacherToken)
    : null;

  if (!teacherSession) {
    redirect(getTeacherBridgeStartUrl());
  }

  async function logoutTeacher() {
    "use server";
    const store = await cookies();
    // 수시콕 선생님 세션만 삭제합니다.
    store.delete(TEACHER_SESSION_COOKIE);
    const base = process.env.NEXT_PUBLIC_UNIKOK_BASE_URL?.trim()
      || process.env.NEXT_PUBLIC_UNIKOK_ORIGIN?.trim()
      || "http://localhost:3000";
    let loginUrl = "http://localhost:3000/teacher-login";
    try {
      const url = new URL("/teacher-login", base);
      if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) {
        loginUrl = url.toString();
      }
    } catch { /* 비정상 환경변수를 이동 주소로 사용하지 않습니다. */ }
    // 브리지 즉시 재접속을 피하고 유니콕 선생님 로그인 화면으로 이동합니다.
    redirect(loginUrl);
  }

  let context: TeacherContext | null = null;
  let contextError = "";
  try { context = await loadTeacherContext(); }
  catch (error) { contextError = error instanceof TeacherStudentError ? error.message : "담당 학년·반 정보를 조회하지 못했습니다. 잠시 후 다시 조회해 주세요."; }

  const schoolName = context?.schoolName || teacherSession.schoolName || "학교 정보 미연결";
  const fullName = context?.name || teacherSession.fullName || "선생님 정보 미연결";
  const email = context?.email || teacherSession.email;
  const initial = fullName.slice(0, 1) || "선";

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(148,163,184,0.10),transparent_35%),linear-gradient(to_bottom,#f8fafc,#eef2f7)]">
      <header className={`${styles.screenOnly} border-b border-slate-200/80 bg-white`} aria-label="선생님 계정 정보">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3 lg:px-8">
          <a href="http://localhost:3000/teacher-admin" aria-label="유니콕 선생님 관리자 페이지로 이동" className="inline-flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            {/* public/logo/susikok-logo-v2.png */}
            <Image src={SUSIKOK_LOGO} alt="수시콕 로고" width={227} height={72} sizes="227px" className="object-contain" style={{ width: 226.8, height: 71.4 }} />
          </a>

          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">학</span>
              <div className="min-w-0">
                <p className="max-w-55 truncate text-xs font-bold text-slate-900" title={schoolName}>{schoolName}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">선생님</p>
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">{initial}</span>
              <div className="min-w-0">
                <p className="max-w-55 truncate text-xs font-bold text-slate-900" title={fullName}>{fullName}</p>
                <p className="mt-0.5 max-w-60 truncate text-[11px] text-slate-500" title={email}>{email || "유니콕에서 다시 이동해 주세요"}</p>
              </div>
            </div>

            <form action={logoutTeacher} className="shrink-0">
              <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">
                로그아웃
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-6 py-8 lg:px-8 lg:py-10">
        <section
          aria-labelledby="school-admin-heading"
          className="relative overflow-hidden rounded-[30px] border-2 border-blue-900 bg-white/90 px-8 py-4 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur"
        >
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.10),transparent_28%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.08),transparent_30%)]" />
          <div className="relative min-w-0">
            <div className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
              TEACHER ADMIN
            </div>

            <div className="mt-8 overflow-x-auto pb-1">
              <div className="flex min-w-max items-center justify-between gap-6">
                <h1 id="school-admin-heading" className="shrink-0 whitespace-nowrap text-2xl font-bold tracking-tight leading-[1.3] text-slate-950 sm:text-3xl xl:text-4xl">
                  선생님 관리자 첫 화면
                </h1>
                <a
                  href="http://localhost:3000/teacher-admin"
                  className="inline-flex min-h-14.5 shrink-0 items-center justify-center whitespace-nowrap rounded-2xl border-2 border-blue-900 bg-blue-50 px-6.5 py-4 text-center text-[18px] font-bold leading-6 text-blue-950 shadow-sm transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                >
                  유니콕 선생님 관리자 페이지로 이동
                </a>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto pb-1" role="region" aria-label="선생님 안내" tabIndex={0}>
              <p className="whitespace-nowrap text-sm leading-normal text-slate-600 sm:text-base">수시콕 선생님 관리자 영역의 시작 페이지입니다. teacher 세션이 없으면 유니콕 통합로그인 시작 주소로 바로 이동하며, 세션이 있으면 현재 페이지에 진입합니다.</p>
            </div>
          </div>
        </section>
        <div className="mt-6">
          <TeacherRoster context={context} error={contextError} initialGrade={initialGrade} initialClass={initialClass} />
        </div>
      </div>
    </main>
  );
}

export default function TeacherAdminPage(props: PageProps) {
  return <Suspense fallback={<main className="min-h-screen bg-slate-50 p-8" role="status">선생님 담당 반 정보를 불러오는 중입니다.</main>}><TeacherAdminGate {...props} /></Suspense>;
}
