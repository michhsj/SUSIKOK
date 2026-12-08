// [수시콕] 선생님 전용 인증·담임 배정·학교 범위 검증. 읽기 전용입니다.
import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TEACHER_SESSION_COOKIE, verifyTeacherSessionToken } from "@/lib/auth/admin-session";

type Row = Record<string, unknown>;
export type TeacherClass = { key: string; grade: string; subject: "담임"; classes: string[] };
export type TeacherContext = { id: string; email: string; name: string; schoolCode: string; schoolName: string; groups: TeacherClass[] };
export type RosterStudent = { id: string; name: string; number: string; email: string };
export type AuthorizedRoster = { teacher: TeacherContext; classInfo: { schoolCode: string; schoolName: string; grade: string; className: string }; students: RosterStudent[] };
export type LinkStatus = "linked" | "not_linked" | "mismatch" | "ambiguous";
export class TeacherStudentError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); this.name = "TeacherStudentError"; }
}
export const NO_STORE_HEADERS = { "Cache-Control": "private, no-store, no-cache, must-revalidate", Pragma: "no-cache", Expires: "0" };
export const record = (v: unknown): v is Row => v !== null && typeof v === "object" && !Array.isArray(v);
export const text = (v: unknown): string => typeof v === "string" || typeof v === "number" && Number.isFinite(v) ? String(v).trim() : "";
export const emailKey = (v: unknown): string => text(v).toLowerCase();
export function normalizeGrade(v: unknown): string {
  const s = text(v); if (["4", "13", "N", "N수생", "N수/기타", "n수생", "n수/기타"].includes(s)) return "13";
  return s.match(/^([1-3])(?:\s*학년)?$/)?.[1] ?? "";
}
export function normalizeClass(v: unknown): string { const m = text(v).match(/^(\d{1,3})(?:\s*반)?$/); return m && Number(m[1]) > 0 ? `${Number(m[1])}반` : ""; }
export const gradeLabel = (g: string): string => g === "13" ? "N수생" : `${g}학년`;
export function teacherJson(body: unknown, status = 200) { return NextResponse.json(body, { status, headers: NO_STORE_HEADERS }); }
export function teacherErrorResponse(error: unknown) {
  if (error instanceof TeacherStudentError) return teacherJson({ success: false, code: error.code, message: error.message }, error.status);
  console.error("[susikok/teacher-read] unexpected error", error instanceof Error ? error.name : "unknown");
  return teacherJson({ success: false, code: "STUDENT_READ_FAILED", message: "학생의 저장 정보를 조회하지 못했습니다. 잠시 후 다시 시도해 주세요." }, 500);
}
export async function requireTeacherSession() {
  const store = await cookies();
  const token = store.get(TEACHER_SESSION_COOKIE)?.value;
  const session = token ? verifyTeacherSessionToken(token) : null;
  if (!session || session.role !== "TEACHER" || !text(session.sub) || !emailKey(session.email) || !text(session.schoolCode) || !text(session.schoolName)) {
    throw new TeacherStudentError(401, "TEACHER_LOGIN_REQUIRED", "유니콕 선생님 화면에서 수시콕으로 다시 이동해 주세요.");
  }
  return { id: session.sub, email: emailKey(session.email), name: text(session.fullName) || "선생님", schoolCode: text(session.schoolCode), schoolName: text(session.schoolName) };
}
function remoteEndpoint(path: string, envName: string): URL {
  try {
    const base = new URL(process.env.NEXT_PUBLIC_UNIKOK_BASE_URL?.trim() || process.env.NEXT_PUBLIC_UNIKOK_ORIGIN?.trim() || "http://localhost:3000");
    const configured = process.env[envName]?.trim();
    const url = configured ? new URL(configured) : new URL(path, base);
    if (!["http:", "https:"].includes(base.protocol) || base.username || base.password || url.origin !== base.origin || url.username || url.password || url.hash) throw new Error();
    return url;
  } catch { throw new TeacherStudentError(500, "UNIKOK_API_CONFIG", "유니콕 API 주소는 유니콕 기본 주소와 같은 출처여야 합니다."); }
}
async function fetchTeacherApi(url: URL): Promise<Row> {
  const store = await cookies();
  // 학생·학교관리자·통합관리자 및 수시콕 세션 쿠키를 유니콕으로 전달하지 않습니다.
  const roleCookies = store.getAll().filter(c => /^unikok-.+-teacher-auth-token(?:\.\d+)?$/.test(c.name));
  if (!roleCookies.length) throw new TeacherStudentError(401, "UNIKOK_TEACHER_LOGIN_REQUIRED", "유니콕 선생님 전용 로그인이 필요합니다. 유니콕에서 다시 로그인해 주세요.");
  let response: Response;
  try {
    response = await fetch(url.toString(), { headers: { cookie: roleCookies.map(c => `${c.name}=${c.value}`).join("; "), accept: "application/json", "x-unikok-actor-role": "teacher" }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000) });
  } catch { throw new TeacherStudentError(502, "UNIKOK_CONNECTION_FAILED", "유니콕 선생님 조회 서버에 연결하지 못했습니다."); }
  const value: unknown = await response.json().catch(() => null);
  if (!response.ok || !record(value) || value.success !== true) throw new TeacherStudentError(response.status === 401 || response.status === 403 ? response.status : 502, "UNIKOK_READ_FAILED", "유니콕 선생님 로그인과 담당 반 설정을 확인해 주세요.");
  return value;
}
export async function loadTeacherContext(): Promise<TeacherContext> {
  const local = await requireTeacherSession();
  const data = await fetchTeacherApi(remoteEndpoint("/api/auth/teacher-me", "UNIKOK_TEACHER_ME_API_URL"));
  const user = record(data.user) ? data.user : null;
  const profile = record(data.profile) ? data.profile : user && record(user.profile) ? user.profile : null;
  const school = record(data.school) ? data.school : user && record(user.school) ? user.school : null;
  if (!user || user.role !== "teacher" || text(user.id) !== local.id || emailKey(user.email) !== local.email || user.is_active === false || profile?.is_active === false || school?.is_active === false) throw new TeacherStudentError(403, "TEACHER_IDENTITY_MISMATCH", "유니콕과 수시콕의 선생님 계정이 다르거나 비활성 상태입니다.");
  const schoolCode = text(user.school_code) || text(profile?.school_code) || text(school?.code);
  const schoolName = text(user.school_name) || text(profile?.school_name) || text(school?.name);
  if (!schoolCode || !schoolName || schoolCode !== local.schoolCode || schoolName !== local.schoolName) throw new TeacherStudentError(403, "TEACHER_SCHOOL_MISMATCH", "유니콕과 수시콕의 학교 소속이 다릅니다. 같은 계정으로 다시 연결해 주세요.");
  const arrays = [user.assigned_classes, profile?.assigned_classes, record(user.profile) ? user.profile.assigned_classes : undefined].filter(Array.isArray);
  if (!arrays.length) throw new TeacherStudentError(502, "ASSIGNMENTS_UNAVAILABLE", "유니콕 담당 반 응답을 확인하지 못했습니다. 미배정으로 처리하지 않습니다.");
  const grouped = new Map<string, Set<string>>();
  for (const rows of arrays) for (const row of rows) {
    if (!record(row)) throw new TeacherStudentError(502, "ASSIGNMENTS_INVALID", "유니콕 담당 반 응답 형식을 확인해 주세요.");
    if (row.is_active !== true || text(row.subject_name) !== "담임") continue;
    const grade = normalizeGrade(row.grade_level), className = normalizeClass(row.class_name);
    if (!grade || !className) throw new TeacherStudentError(502, "ASSIGNMENTS_INVALID", "담임 학년·반 설정이 올바르지 않습니다.");
    const classes = grouped.get(grade) ?? new Set<string>(); classes.add(className); grouped.set(grade, classes);
  }
  return { ...local, name: text(user.full_name) || local.name, groups: [...grouped].sort(([a], [b]) => a.localeCompare(b, "ko", { numeric: true })).map(([grade, classes]) => ({ key: `${grade}::담임`, grade, subject: "담임", classes: [...classes].sort((a, b) => a.localeCompare(b, "ko", { numeric: true })) })) };
}
export async function loadAuthorizedRoster(gradeValue: unknown, classValue: unknown): Promise<AuthorizedRoster> {
  const teacher = await loadTeacherContext();
  const grade = normalizeGrade(gradeValue), className = normalizeClass(classValue);
  if (!grade || !className) throw new TeacherStudentError(400, "INVALID_CLASS", "올바른 학년과 반을 선택해 주세요.");
  if (!teacher.groups.some(g => g.grade === grade && g.classes.includes(className))) throw new TeacherStudentError(403, "CLASS_FORBIDDEN", "현재 담임으로 배정된 반만 조회할 수 있습니다.");
  const url = remoteEndpoint("/api/teacher/class-students", "UNIKOK_TEACHER_CLASS_STUDENTS_API_URL"); url.searchParams.set("grade", grade); url.searchParams.set("class", className);
  const data = await fetchTeacherApi(url);
  const actor = record(data.teacher) ? data.teacher : null, info = record(data.class_info) ? data.class_info : null;
  if (!actor || emailKey(actor.email) !== teacher.email) throw new TeacherStudentError(403, "ROSTER_TEACHER_MISMATCH", "학생명단의 선생님 계정이 일치하지 않습니다.");
  if (!info || text(info.school_code) !== teacher.schoolCode || text(info.school_name) !== teacher.schoolName || normalizeGrade(info.grade_level) !== grade || normalizeClass(info.class_name) !== className || !Array.isArray(data.students)) throw new TeacherStudentError(502, "ROSTER_SCOPE_INVALID", "학생명단의 학교·학년·반 응답을 확인해 주세요.");
  const ids = new Set<string>();
  const students: RosterStudent[] = data.students.map((row: unknown) => {
    if (!record(row) || !text(row.id) || ids.has(text(row.id))) throw new TeacherStudentError(502, "ROSTER_STUDENT_INVALID", "학생 식별정보가 없거나 중복되어 조회를 중단했습니다.");
    ids.add(text(row.id));
    return { id: text(row.id), email: emailKey(row.email), name: text(row.name), number: text(row.student_number) };
  });
  return { teacher, classInfo: { schoolCode: teacher.schoolCode, schoolName: teacher.schoolName, grade, className }, students };
}
const studentSelect = {
  id: true, email: true, name: true, isActive: true, role: true, gradeLevel: true,
  school: { select: { schoolCode: true, schoolName: true, isActive: true } },
  _count: { select: { savedRecruitmentUnits: true } },
  savedRecruitmentUnits: { take: 1, orderBy: { updatedAt: "desc" as const }, select: { updatedAt: true } },
} as const;
async function findLocalStudents(emails: string[]) {
  return prisma.user.findMany({ where: { role: "STUDENT", OR: emails.map(email => ({ email: { equals: email, mode: "insensitive" as const } })) }, select: studentSelect });
}
export type LocalStudent = Awaited<ReturnType<typeof findLocalStudents>>[number];
export type StudentLink = { student: RosterStudent; user: LocalStudent | null; status: LinkStatus; message: string };
export async function linkRosterStudents(roster: AuthorizedRoster): Promise<StudentLink[]> {
  const keys = [...new Set(roster.students.map(s => s.email).filter(Boolean))], byEmail = new Map<string, LocalStudent[]>(), frequency = new Map<string, number>();
  for (const s of roster.students) if (s.email) frequency.set(s.email, (frequency.get(s.email) ?? 0) + 1);
  for (let i = 0; i < keys.length; i += 100) for (const user of await findLocalStudents(keys.slice(i, i + 100))) { const key = emailKey(user.email); byEmail.set(key, [...(byEmail.get(key) ?? []), user]); }
  return roster.students.map(student => {
    const found = byEmail.get(student.email) ?? [];
    if (!student.email || !found.length) return { student, user: null, status: "not_linked", message: "수시콕 연결 계정이 없거나 유니콕 학생 이메일이 제공되지 않았습니다." };
    if (frequency.get(student.email) !== 1 || found.length !== 1) return { student, user: null, status: "ambiguous", message: "학생 계정 연결이 중복되어 조회할 수 없습니다." };
    const user = found[0];
    // 수시콕 User에는 반 필드가 없습니다. 반 권한은 학교코드로 한정된 유니콕 원본 담임명단으로 검증합니다.
    if (user.role !== "STUDENT" || !user.isActive || user.id === roster.teacher.id || emailKey(user.email) === roster.teacher.email || !user.school?.isActive || user.school.schoolCode !== roster.classInfo.schoolCode || user.school.schoolName !== roster.classInfo.schoolName || normalizeGrade(user.gradeLevel) !== roster.classInfo.grade) return { student, user: null, status: "mismatch", message: "수시콕 계정의 역할·활성 상태·학교·학년이 일치하지 않습니다." };
    return { student, user, status: "linked", message: "조회 가능" };
  });
}
export async function authorizeRosterStudent(grade: unknown, className: unknown, studentId: unknown) {
  const id = text(studentId);
  if (!id || id.startsWith("unikok:")) throw new TeacherStudentError(400, "INVALID_STUDENT_ID", "올바른 유니콕 학생 ID가 필요합니다.");
  const roster = await loadAuthorizedRoster(grade, className);
  const student = roster.students.find(s => s.id === id);
  if (!student) throw new TeacherStudentError(403, "STUDENT_FORBIDDEN", "현재 담당 반 명단의 학생만 조회할 수 있습니다.");
  if (student.email && roster.students.filter(s => s.email === student.email).length !== 1) throw new TeacherStudentError(409, "STUDENT_LINK_AMBIGUOUS", "학생 계정 연결이 중복되어 조회할 수 없습니다.");
  const link = (await linkRosterStudents({ ...roster, students: [student] }))[0];
  if (!link?.user) throw new TeacherStudentError(409, "STUDENT_LINK_REQUIRED", link?.message || "학생 연결을 확인해 주세요.");
  return { roster, student, user: link.user };
}
export function buildStudentStrategyHref(grade: string, className: string, studentId: string, print = false): string {
  const query = new URLSearchParams({ grade, class: className, studentId });
  return `/teacher-admin/student-strategy${print ? "/print" : ""}?${query.toString()}`;
}
export async function getClassStudentList(grade: unknown, className: unknown) {
  const roster = await loadAuthorizedRoster(grade, className);
  const linked = await linkRosterStudents(roster);
  const students = linked.map(({ student, user, status, message }) => ({
    id: student.id, name: student.name, number: student.number, linkStatus: status, message,
    savedCount: user ? user._count.savedRecruitmentUnits : null,
    updatedAt: user ? user.savedRecruitmentUnits[0]?.updatedAt.toISOString() ?? null : null,
    strategyUrl: user ? buildStudentStrategyHref(roster.classInfo.grade, roster.classInfo.className, student.id) : null,
  })).sort((a, b) => a.number.localeCompare(b.number, "ko", { numeric: true }) || a.name.localeCompare(b.name, "ko"));
  return { classInfo: roster.classInfo, students };
}
export type TeacherRosterList = Awaited<ReturnType<typeof getClassStudentList>>;
