// [수시콕] 담당 학생 저장 스냅샷만 읽습니다. 재계산·저장·삭제·우선순위 변경은 하지 않습니다.
import "server-only";
import { prisma } from "@/lib/prisma";
import { hasActiveAnalysisMembership } from "@/lib/membership";
import { authorizeRosterStudent, TeacherStudentError, text, record } from "./teacher-student-access";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type SavedStrategy = {
  priority: number; savedAt: string; updatedAt: string;
  identity: { region: string; universityName: string; admissionType: string; admissionName: string; track: string; collegeName: string; recruitmentUnit: string };
  recruitmentCount: Json; summaryFields: Json; yearTable: Json; charts: Json; premium: Json;
};
export type TeacherStrategyData = {
  student: { name: string; number: string; schoolName: string; grade: string; className: string };
  items: SavedStrategy[];
  backUrl: string;
  printUrl: string;
};
function json(value: unknown): Json {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (Array.isArray(value)) return value.map(json);
  if (record(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, json(v)]));
  return null;
}
export async function loadTeacherStudentStrategy(grade: unknown, className: unknown, studentId: unknown): Promise<TeacherStrategyData> {
  const { roster, student, user } = await authorizeRosterStudent(grade, className, studentId);
  // 학생 본인 페이지의 유료 이용권 조건을 우회하지 않습니다. 선생님 자신의 이용권으로 대체하지 않습니다.
  if (!(await hasActiveAnalysisMembership(user.id))) throw new TeacherStudentError(403, "STUDENT_MEMBERSHIP_REQUIRED", "해당 학생의 유효한 분석 이용권을 확인할 수 없어 저장 전략 상세·인쇄를 제공하지 않습니다.");
  const rows = await prisma.studentSavedRecruitmentUnit.findMany({
    where: { userId: user.id }, orderBy: [{ priority: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: {
      priority: true, createdAt: true, updatedAt: true,
      snapshotRegion: true, snapshotUniversityName: true, snapshotAdmissionType: true, snapshotAdmissionName: true,
      snapshotTrack: true, snapshotCollegeName: true, snapshotRecruitmentUnit: true,
      snapshotIdentity: true, snapshotRecruitmentCount: true, snapshotSummaryFields: true,
      snapshotYearTable: true, snapshotCharts: true, snapshotPremium: true,
    },
  });
  const items: SavedStrategy[] = rows.map(row => {
    const identity = record(row.snapshotIdentity) ? row.snapshotIdentity : {};
    return {
      priority: row.priority, savedAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
      identity: {
        region: text(identity.region) || text(row.snapshotRegion), universityName: text(identity.universityName) || text(row.snapshotUniversityName),
        admissionType: text(identity.admissionType) || text(row.snapshotAdmissionType), admissionName: text(identity.admissionName) || text(row.snapshotAdmissionName),
        track: text(identity.track) || text(row.snapshotTrack), collegeName: text(identity.collegeName) || text(row.snapshotCollegeName), recruitmentUnit: text(identity.recruitmentUnit) || text(row.snapshotRecruitmentUnit),
      },
      recruitmentCount: json(row.snapshotRecruitmentCount), summaryFields: json(row.snapshotSummaryFields), yearTable: json(row.snapshotYearTable), charts: json(row.snapshotCharts), premium: json(row.snapshotPremium),
    };
  });
  const q = new URLSearchParams({ grade: roster.classInfo.grade, class: roster.classInfo.className });
  const target = new URLSearchParams({ ...Object.fromEntries(q), studentId: student.id });
  return { student: { name: student.name || "이름 미지정", number: student.number, schoolName: roster.classInfo.schoolName, grade: roster.classInfo.grade, className: roster.classInfo.className }, items,
    backUrl: `/teacher-admin?${q.toString()}`, printUrl: `/teacher-admin/student-strategy/print?${target.toString()}` };
}
