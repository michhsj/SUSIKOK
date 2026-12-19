"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { EntitlementFeatureCode, EntitlementGrantType, EntitlementStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/auth/admin-session";

export type BulkSchoolOption = {
  id: string;
  sido: string;
  schoolName: string;
  schoolCode: string;
  grades: number[];
};
export type BulkSelection = { sido: string; schoolId: string; grade: string };
export type BulkPreview = {
  selection: BulkSelection;
  schoolLabel: string;
  gradeLabel: string;
  studentIds: string[];
  eligibleIds: string[];
  total: number;
  eligible: number;
  skipped: number;
};
export type BulkResult<T> = { success: true; data: T } | { success: false; message: string };

const MAX_BULK_STUDENTS = 2000;
const DURATION_MS = 30 * 24 * 60 * 60 * 1000;
class BulkAccessError extends Error {}

async function requireBulkAdmin() {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  const session = verifyAdminSessionToken(token);
  if (
    !session || session.role !== "ADMIN" ||
    typeof session.sub !== "string" || !session.sub.trim() ||
    typeof session.exp !== "number" || !Number.isFinite(session.exp) ||
    session.exp <= Math.floor(Date.now() / 1000)
  ) {
    throw new BulkAccessError("관리자 로그인이 필요합니다. 다시 로그인해 주세요.");
  }
  // Reuse the existing signed administrator session. It is not a student/teacher cookie.
  return session;
}

function selectionValue(value: unknown): BulkSelection {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BulkAccessError("시/도, 학교, 학년을 선택해 주세요.");
  }
  const input = value as Record<string, unknown>;
  const sido = typeof input.sido === "string" ? input.sido.trim() : "";
  const schoolId = typeof input.schoolId === "string" ? input.schoolId.trim() : "";
  const grade = typeof input.grade === "string" ? input.grade.trim() : "";
  if (!sido || sido.length > 100 || !schoolId || schoolId.length > 200 || !/^(all|[1-9]|1[0-2])$/.test(grade)) {
    throw new BulkAccessError("시/도와 학교를 지정하고 학년을 선택해 주세요.");
  }
  return { sido, schoolId, grade };
}

function errorResult(error: unknown): { success: false; message: string } {
  if (error instanceof BulkAccessError) return { success: false, message: error.message };
  if (error && typeof error === "object" && "code" in error && error.code === "P2034") {
    return { success: false, message: "다른 권한 변경과 겹쳐 적용하지 않았습니다. 대상 인원을 다시 확인해 주세요." };
  }
  return { success: false, message: "일괄 권한 처리를 완료하지 못했습니다. 목록과 이용권 상태를 확인한 뒤 다시 시도해 주세요." };
}

export async function getBulkAccessSchools(): Promise<BulkResult<BulkSchoolOption[]>> {
  try {
    await requireBulkAdmin();
    const [schools, groups] = await Promise.all([
      prisma.school.findMany({
        where: { isActive: true, users: { some: { role: UserRole.STUDENT, isActive: true } } },
        select: { id: true, sido: true, schoolName: true, schoolCode: true },
        orderBy: [{ sido: "asc" }, { schoolName: "asc" }, { id: "asc" }],
      }),
      prisma.user.groupBy({
        by: ["schoolId", "gradeLevel"],
        where: { role: UserRole.STUDENT, isActive: true, schoolId: { not: null } },
        _count: { _all: true },
      }),
    ]);
    return {
      success: true,
      data: schools.map((school) => ({
        ...school,
        grades: Array.from(new Set(groups
          .filter((group) => group.schoolId === school.id && group.gradeLevel !== null)
          .map((group) => group.gradeLevel as number)
          .filter((grade) => Number.isInteger(grade) && grade >= 1 && grade <= 12)))
          .sort((a, b) => a - b),
      })),
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function previewBulkStudentAccess(input: BulkSelection): Promise<BulkResult<BulkPreview>> {
  try {
    await requireBulkAdmin();
    const selection = selectionValue(input);
    const school = await prisma.school.findUnique({
      where: { id: selection.schoolId },
      select: { id: true, sido: true, schoolName: true, isActive: true },
    });
    if (!school || !school.isActive || school.sido !== selection.sido) {
      throw new BulkAccessError("선택한 시/도와 학교 정보를 다시 확인해 주세요.");
    }
    const now = new Date();
    const students = await prisma.user.findMany({
      where: {
        role: UserRole.STUDENT, isActive: true, schoolId: school.id,
        ...(selection.grade === "all" ? {} : { gradeLevel: Number(selection.grade) }),
      },
      select: {
        id: true,
        entitlements: {
          where: { featureCode: EntitlementFeatureCode.ANALYSIS_30D, status: EntitlementStatus.ACTIVE, expiresAt: { gt: now } },
          select: { id: true }, take: 1,
        },
      },
      orderBy: { id: "asc" }, take: MAX_BULK_STUDENTS + 1,
    });
    if (students.length > MAX_BULK_STUDENTS) {
      throw new BulkAccessError("한 번에 최대 2,000명까지 가능합니다. 학년을 지정해 주세요.");
    }
    const studentIds = students.map((student) => student.id);
    const eligibleIds = students.filter((student) => student.entitlements.length === 0).map((student) => student.id);
    return {
      success: true,
      data: {
        selection, schoolLabel: school.schoolName,
        gradeLabel: selection.grade === "all" ? "전체 학년" : `${selection.grade}학년`,
        studentIds, eligibleIds, total: studentIds.length,
        eligible: eligibleIds.length, skipped: studentIds.length - eligibleIds.length,
      },
    };
  } catch (error) {
    return errorResult(error);
  }
}

function checkedIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > MAX_BULK_STUDENTS ||
      value.some((id) => typeof id !== "string" || !id || id.length > 200)) {
    throw new BulkAccessError("대상 인원을 다시 확인해 주세요.");
  }
  const ids = [...value] as string[];
  if (new Set(ids).size !== ids.length) throw new BulkAccessError("대상 인원을 다시 확인해 주세요.");
  return ids.sort();
}
function sameIds(left: string[], right: string[]) {
  return left.length === right.length && left.every((id, i) => id === right[i]);
}

export async function applyBulkStudentAccess(input: {
  selection: BulkSelection;
  expectedStudentIds: string[];
  expectedEligibleIds: string[];
  confirmed: boolean;
}): Promise<BulkResult<{ created: number; skipped: number; expiresAt: string }>> {
  let outcome: { created: number; skipped: number; expiresAt: string };
  try {
    const admin = await requireBulkAdmin();
    if (!input || input.confirmed !== true) throw new BulkAccessError("대상과 30일 권한 적용 내용을 확인해 주세요.");
    const selection = selectionValue(input.selection);
    const expectedIds = checkedIds(input.expectedStudentIds);
    const expectedEligible = checkedIds(input.expectedEligibleIds);
    if (!expectedIds.length || !expectedEligible.length) throw new BulkAccessError("신규 권한을 적용할 학생이 없습니다.");
    const expectedSet = new Set(expectedIds);
    if (expectedEligible.some((id) => !expectedSet.has(id))) throw new BulkAccessError("대상 인원을 다시 확인해 주세요.");

    outcome = await prisma.$transaction(async (tx) => {
      const school = await tx.school.findUnique({
        where: { id: selection.schoolId },
        select: { id: true, sido: true, isActive: true },
      });
      if (!school || !school.isActive || school.sido !== selection.sido) {
        throw new BulkAccessError("선택한 시/도와 학교 정보를 다시 확인해 주세요.");
      }
      const now = new Date();
      const students = await tx.user.findMany({
        where: {
          role: UserRole.STUDENT, isActive: true, schoolId: school.id,
          ...(selection.grade === "all" ? {} : { gradeLevel: Number(selection.grade) }),
        },
        select: {
          id: true,
          entitlements: {
            where: { featureCode: EntitlementFeatureCode.ANALYSIS_30D, status: EntitlementStatus.ACTIVE, expiresAt: { gt: now } },
            select: { id: true }, take: 1,
          },
        },
        orderBy: { id: "asc" }, take: MAX_BULK_STUDENTS + 1,
      });
      const actualIds = students.map((student) => student.id).sort();
      const eligibleIds = students.filter((student) => student.entitlements.length === 0).map((student) => student.id).sort();
      if (students.length > MAX_BULK_STUDENTS || !sameIds(actualIds, expectedIds) || !sameIds(eligibleIds, expectedEligible)) {
        throw new BulkAccessError("대상 학생 또는 이용권 상태가 변경되었습니다. 대상 인원을 다시 확인해 주세요.");
      }
      const expiresAt = new Date(now.getTime() + DURATION_MS);
      const result = await tx.userEntitlement.createMany({
        data: eligibleIds.map((userId) => ({
          userId,
          featureCode: EntitlementFeatureCode.ANALYSIS_30D,
          grantType: EntitlementGrantType.ADMIN,
          status: EntitlementStatus.ACTIVE,
          startsAt: now, expiresAt,
          allowedSubmissionCount: 1, usedSubmissionCount: 0, analysisUnlimited: true,
          memo: `관리자 일괄 30일 권한 부여 · admin=${admin.sub}`,
        })),
      });
      if (result.count !== eligibleIds.length) throw new BulkAccessError("전체 대상에 적용하지 못했습니다. 다시 확인해 주세요.");
      return { created: result.count, skipped: students.length - result.count, expiresAt: expiresAt.toISOString() };
    }, { isolationLevel: "Serializable", maxWait: 5000, timeout: 30000 });
  } catch (error) {
    return errorResult(error);
  }
  // Do not report a committed grant as failed only because cache refresh failed.
  try { revalidatePath("/admin/students"); } catch { /* Refresh the page to see current data. */ }
  return { success: true, data: outcome };
}
