// [수시콕] src/app/school-admin/page.tsx — 서버 컴포넌트
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SCHOOL_ADMIN_SESSION_COOKIE } from "@/lib/auth/admin-session";
import { requireSchoolDashboardAccess, loadSchoolDashboard } from "@/lib/school-dashboard";
import SchoolDashboardView from "./school-dashboard-view";

export const metadata = { title: "학교관리자 대시보드 | 수시콕" };

async function logoutSchoolAdmin() {
  "use server";
  const store = await cookies();
  // 수시콕 학교관리자 전용 쿠키만 삭제합니다. 다른 역할·서비스 세션은 유지합니다.
  store.delete(SCHOOL_ADMIN_SESSION_COOKIE);
  const base = process.env.NEXT_PUBLIC_UNIKOK_BASE_URL?.trim()
    || process.env.UNIKOK_INTEGRATION_ORIGIN?.trim()
    || "http://localhost:3000";
  let loginUrl = "http://localhost:3000/school-login";
  try {
    const url = new URL("/school-login", base);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) {
      loginUrl = url.toString();
    }
  } catch { /* 잘못된 설정값은 이동 주소로 사용하지 않습니다. */ }
  // 내부 로그인/브리지로 즉시 재접속하지 않고 유니콕 로그인 화면으로 이동합니다.
  redirect(loginUrl);
}
export default function SchoolAdminPage() {
  return (
    <Suspense fallback={<main style={{ padding: 32 }} role="status">학교 현황을 불러오는 중입니다.</main>}>
      <SchoolDashboardGate />
    </Suspense>
  );
}
async function SchoolDashboardGate() {
  await connection();
  // Next.js의 인증 redirect 예외는 아래 조회 실패 catch에서 가로채지 않습니다.
  const user = await requireSchoolDashboardAccess();
  let data: Awaited<ReturnType<typeof loadSchoolDashboard>> | null = null;
  try {
    data = await loadSchoolDashboard(user);
  } catch {
    // 데이터 조회 실패만 처리합니다. JSX 생성 및 렌더링은 try/catch 밖에서 합니다.
    data = null;
  }
  if (data === null) {
    return <DashboardLoadError />;
  }
  return <SchoolDashboardView data={data} logoutAction={logoutSchoolAdmin} />;
}
function DashboardLoadError() {
  const base = process.env.NEXT_PUBLIC_UNIKOK_BASE_URL?.trim() || process.env.UNIKOK_INTEGRATION_ORIGIN?.trim() || "http://localhost:3000";
  let back = "http://localhost:3000/school-admin";
  try {
    const url = new URL("/school-admin", base);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) back = url.toString();
  } catch { /* 비정상 설정값을 링크에 직접 표시하지 않습니다. */ }
  return (
    <main style={{ minHeight: "100vh", padding: "48px 20px", background: "#faf9ff", color: "#35224e", fontFamily: "sans-serif" }}>
      <section style={{ maxWidth: 900, margin: "0 auto", padding: 28, border: "1px solid #ddd6fe", borderRadius: 18, background: "#fff" }}>
        <h1>학교 현황을 불러오지 못했습니다.</h1>
        <p role="alert">유니콕 학교관리자 로그인과 수시콕 학교 소속 연결, 학교 현황 API 설정을 확인해 주세요.</p>
        <p>실제 조회 결과가 확인되지 않았으므로 학생·선생님 수를 0명으로 표시하지 않습니다.</p>
        <p><a href="/school-admin">다시 조회</a> · <a href={back}>유니콕 학교관리자에서 로그인 확인</a></p>
      </section>
    </main>
  );
}
