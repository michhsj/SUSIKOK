// [수시콕] src/lib/school-dashboard-types.ts
export type SchoolAssignment = { grade: string; className: string; subject: string; active: boolean | null };
export type SchoolTeacher = { id: string; name: string; active: boolean; assignmentsKnown: boolean; assignments: SchoolAssignment[] };
export type SchoolStudent = {
  id: string; name: string; grade: string; className: string; number: string; active: boolean; signupStatus: string;
  linkStatus: "linked" | "not_linked" | "mismatch" | "ambiguous" | "unavailable";
  scoreSaved: boolean | null; strategyCount: number | null; lastSaved: string | null;
};
export type SchoolDashboardData = {
  school: { code: string; name: string; region: string; district: string };
  administrator: { name: string; email: string };
  fetchedAt: string; students: SchoolStudent[]; teachers: SchoolTeacher[];
  teacherError: string | null; usageError: string | null;
};
