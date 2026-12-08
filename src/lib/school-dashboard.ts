// [수시콕] src/lib/school-dashboard.ts — 서버 전용
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SCHOOL_ADMIN_SESSION_COOKIE, verifySchoolAdminSessionToken } from "@/lib/auth/admin-session";
import type { SchoolDashboardData, SchoolStudent, SchoolTeacher } from "./school-dashboard-types";

const text = (value: unknown): string => typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
const emailKey = (value: unknown) => text(value).toLowerCase();
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
function grade(value: unknown): string {
  const s = text(value);
  if (["4", "13", "N", "N수생", "N수/기타", "n수생", "n수/기타"].includes(s)) return "13";
  return s.match(/^([1-3])(?:학년)?$/)?.[1] || s;
}
function classLabel(value: unknown): string {
  const s = text(value), match = s.match(/^(\d+)(?:반)?$/);
  return match ? `${Number(match[1])}반` : s;
}
function bridgeStart(): string {
  const value = process.env.UNIKOK_SCHOOL_ADMIN_BRIDGE_START_URL?.trim();
  if (!value) throw new Error("UNIKOK_SCHOOL_ADMIN_BRIDGE_START_URL 설정을 확인해 주세요.");
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("학교관리자 통합로그인 시작 주소를 확인해 주세요."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error("학교관리자 통합로그인 시작 주소를 확인해 주세요.");
  return url.toString();
}
export type SchoolDashboardAccess = { id: string; name: string; email: string; schoolCode: string; schoolName: string };
export async function requireSchoolDashboardAccess(): Promise<SchoolDashboardAccess> {
  const store = await cookies();
  const token = store.get(SCHOOL_ADMIN_SESSION_COOKIE)?.value;
  const session = token ? verifySchoolAdminSessionToken(token) : null;
  if (!session) redirect(bridgeStart());
  // 예전 쿠키는 소속 정보가 없으므로 임의 학교로 조회하지 않습니다.
  if (!text(session.sub) || !emailKey(session.email) || !text(session.schoolCode) || !text(session.schoolName)) {
    redirect(bridgeStart());
  }
  return { id: session.sub, name: text(session.fullName), email: emailKey(session.email), schoolCode: text(session.schoolCode), schoolName: text(session.schoolName) };
}
const localSelect = {
  id: true, email: true, role: true, isActive: true, gradeLevel: true,
  school: { select: { schoolCode: true, schoolName: true, isActive: true } },
  _count: { select: { mockExamRecords: true, studentRecordGrades: true, savedRecruitmentUnits: true } },
  savedRecruitmentUnits: { take: 1, orderBy: { updatedAt: "desc" as const }, select: { updatedAt: true } },
} as const;
async function findUsers(emails: string[]) {
  return prisma.user.findMany({
    where: { role: UserRole.STUDENT, OR: emails.map(email => ({ email: { equals: email, mode: "insensitive" as const } })) },
    select: localSelect,
  });
}
type LocalUser = Awaited<ReturnType<typeof findUsers>>[number];
export async function loadSchoolDashboard(user: SchoolDashboardAccess): Promise<SchoolDashboardData> {
  const store = await cookies();
  const base = process.env.NEXT_PUBLIC_UNIKOK_BASE_URL?.trim() || process.env.UNIKOK_INTEGRATION_ORIGIN?.trim() || "http://localhost:3000";
  const configured = process.env.UNIKOK_SCHOOL_DASHBOARD_API_URL?.trim();
  let endpoint: URL;
  try {
    const origin = new URL(base);
    endpoint = configured ? new URL(configured) : new URL("/api/school/dashboard-overview", origin);
    if (!["http:", "https:"].includes(endpoint.protocol) || endpoint.origin !== origin.origin || endpoint.username || endpoint.password || endpoint.hash) throw new Error();
  } catch { throw new Error("유니콕 학교 현황 API 주소를 확인해 주세요. 유니콕 기본 주소와 같은 출처를 사용해야 합니다."); }
  // 수시콕 세션, 학생/교사/통합관리자 쿠키를 유니콕으로 전달하지 않습니다.
  const roleCookies = store.getAll().filter(c => /^unikok-.+-school-admin-auth-token(?:\.\d+)?$/.test(c.name));
  if (!roleCookies.length) throw new Error("유니콕 학교관리자 전용 로그인이 필요합니다. 유니콕에서 로그인한 뒤 수시콕으로 다시 이동해 주세요.");
  const response = await fetch(endpoint.toString(), {
    method: "GET", headers: { Accept: "application/json", Cookie: roleCookies.map(c => `${c.name}=${c.value}`).join("; "), "x-unikok-actor-role": "school_admin" },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60000),
  });
  const value: unknown = await response.json().catch(() => null);
  if (!response.ok || !record(value) || value.success !== true) {
    throw new Error("유니콕 학교 현황을 조회하지 못했습니다. 유니콕 학교관리자 로그인을 확인한 뒤 다시 조회해 주세요.");
  }
  const school = value.school, administrator = value.administrator;
  if (!record(school) || !record(administrator) || !text(school.code) || !text(school.name)) throw new Error("유니콕 학교 현황의 학교·관리자 정보가 올바르지 않습니다.");
  if (emailKey(administrator.email) !== user.email || text(school.code) !== user.schoolCode || text(school.name) !== user.schoolName) {
    throw new Error("유니콕과 수시콕의 학교관리자 계정 또는 학교 소속이 다릅니다. 같은 학교관리자로 다시 연결해 주세요.");
  }
  if (!Array.isArray(value.students) || !value.students.every(record) || !Array.isArray(value.teachers) || !value.teachers.every(record)) throw new Error("유니콕 학생·선생님 응답 형식을 확인해 주세요.");
  const studentIds = new Set<string>();
  const remoteStudents = value.students.map(s => {
    const id = text(s.id);
    if (!id || studentIds.has(id)) throw new Error("학생 식별정보가 없거나 중복되어 조회를 중단했습니다.");
    studentIds.add(id);
    return { id, email: emailKey(s.email), name: text(s.name), grade: grade(s.grade), className: classLabel(s.className), number: text(s.number), active: s.active === true, signupStatus: text(s.signupStatus) };
  });
  const teacherIds = new Set<string>();
  const teachers: SchoolTeacher[] = value.teachers.map(t => {
    const id = text(t.id);
    if (!id || teacherIds.has(id) || !Array.isArray(t.assignments) || !t.assignments.every(record)) throw new Error("선생님 식별정보 또는 배정 응답 형식이 올바르지 않습니다.");
    teacherIds.add(id);
    return { id, name: text(t.name), active: t.active === true, assignmentsKnown: t.assignmentsKnown === true,
      assignments: t.assignments.map(a => ({ grade: grade(a.grade), className: classLabel(a.className), subject: text(a.subject), active: a.active === true ? true : a.active === false ? false : null })) };
  });
  const frequency = new Map<string, number>();
  for (const s of remoteStudents) if (s.email) frequency.set(s.email, (frequency.get(s.email) ?? 0) + 1);
  const local = new Map<string, LocalUser[]>();
  let usageError: string | null = null;
  try {
    const emails = [...frequency.keys()];
    for (let i = 0; i < emails.length; i += 100) {
      const found = await findUsers(emails.slice(i, i + 100));
      for (const item of found) local.set(emailKey(item.email), [...(local.get(emailKey(item.email)) ?? []), item]);
    }
  } catch {
    local.clear();
    usageError = "수시콕 저장 현황 조회에 실패했습니다. 학생명단은 표시하지만 성적·전략 저장 여부를 0건이나 미저장으로 처리하지 않습니다.";
  }
  const students: SchoolStudent[] = remoteStudents.map(s => {
    const candidates = local.get(s.email) ?? [];
    let linkStatus: SchoolStudent["linkStatus"] = usageError ? "unavailable" : "not_linked";
    let linked: LocalUser | null = null;
    if (!usageError && (frequency.get(s.email) ?? 0) > 1) linkStatus = "ambiguous";
    else if (!usageError && candidates.length) {
      if (candidates.length !== 1) linkStatus = "ambiguous";
      else {
        const candidate = candidates[0];
        if (!s.active || !candidate.isActive || candidate.role !== UserRole.STUDENT || emailKey(candidate.email) === user.email || !candidate.school?.isActive || candidate.school.schoolCode !== user.schoolCode || !s.grade || grade(candidate.gradeLevel) !== s.grade) linkStatus = "mismatch";
        else { linked = candidate; linkStatus = "linked"; }
      }
    }
    // 내부 수시콕 사용자 ID와 학생 이메일은 브라우저에 보내지 않습니다.
    return { id: s.id, name: s.name, grade: s.grade, className: s.className, number: s.number, active: s.active, signupStatus: s.signupStatus, linkStatus,
      scoreSaved: linked ? linked._count.mockExamRecords + linked._count.studentRecordGrades > 0 : null,
      strategyCount: linked ? linked._count.savedRecruitmentUnits : null,
      lastSaved: linked ? linked.savedRecruitmentUnits[0]?.updatedAt.toISOString() ?? null : null };
  }).sort((a, b) => a.grade.localeCompare(b.grade, "ko", { numeric: true }) || a.className.localeCompare(b.className, "ko", { numeric: true }) || a.number.localeCompare(b.number, "ko", { numeric: true }) || a.name.localeCompare(b.name, "ko"));
  const remoteDate = text(value.fetchedAt);
  return {
    school: { code: text(school.code), name: text(school.name), region: text(school.region), district: text(school.district) },
    administrator: { name: text(administrator.name) || user.name || "학교관리자", email: user.email },
    fetchedAt: remoteDate && !Number.isNaN(Date.parse(remoteDate)) ? remoteDate : new Date().toISOString(),
    students, teachers, teacherError: typeof value.teacherError === "string" ? value.teacherError : null, usageError,
  };
}
