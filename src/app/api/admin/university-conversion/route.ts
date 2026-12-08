import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateUniversityConversionSummaryFromTestSet } from "@/lib/university-conversion/calculate-rule-summary";
import {
  Prisma,
  UniversityConversionAttendanceLabelType,
  UniversityConversionRuleAction,
  UniversityConversionRuleMode,
  UniversityConversionRuleStatus,
} from "@prisma/client";

type AttendanceRowType = "fixed" | "range" | "above";
type SocialScienceSelectionMode = "combined_subjects" | "best_group";
type CareerSocialScienceSelectionMode = "separate" | "best_group";
type SubjectCalculationMode = "integrated" | "separate_weighted";
type IntegratedSelectionMode = "count_limit" | "all_selected";
type CommonSelectionMode = "per_subject_count" | "top_n_across_selected_subjects";
type CommonWeightMode = "by_subject" | "by_rank";
type CareerSelectionMode = "per_subject_count" | "top_n_across_selected_subjects";
type FinalFormulaValueKey =
  | "commonScore"
  | "careerScore"
  | "attendanceScore"
  | "creditSum";

const PRISMA_INTERACTIVE_TX_OPTIONS = {
  maxWait: 10_000,
  timeout: 30_000,
} as const;

type CareerSubjectKey =
  | "국어"
  | "수학"
  | "영어"
  | "사회"
  | "과학"
  | "기타과목";

type CareerSubjectSelections = Record<CareerSubjectKey, boolean>;
type CareerUseAllSubjects = Record<CareerSubjectKey, boolean>;
type CareerReflectionCounts = Record<CareerSubjectKey, string>;
type CareerAchievementScoreMode = "direct_score" | "ratio_grade";
type CareerAchievementAutoGradeMode = "manual" | "fixed_ratio_percentile_auto";
type CareerAchievementAutoGradeRatios = Record<"A" | "B" | "C", string>;
type AchievementRatioScoreRow = {
  grade: string;
  ratio: string;
  score: string;
};

type AttendanceRow = {
  id: string;
  labelType: AttendanceRowType;
  label?: string;
  upper?: string;
  lower?: string;
  score: string;
};

type TargetValues = {
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
};

type SaveAction = "draft" | "review" | "activate";

type ScoreTableApplyMode = "NONE" | "INTEGRATED_AVERAGE_TO_BASE_SCORE";
type ScoreTableSourceMetric = "INTEGRATED_AVERAGE_SCORE" | "COMMON_SCORE";
type ScoreTableBaseColumn =
  | "SCORE_1000"
  | "SCORE_700"
  | "SCORE_400"
  | "SCORE_200"
  | "SCORE_150";

type ScoreTableBindingPayload = {
  applyMode: ScoreTableApplyMode;
  sourceMetric: ScoreTableSourceMetric;
  baseColumn: ScoreTableBaseColumn;
};

type ScoreTableRowPayload = {
  minScore: number;
  maxScore: number;
  finalGrade: number;
  score1000: number;
  score700: number;
  score400: number;
  score200: number;
  score150: number;
  sortOrder: number;
};

type SaveUniversityConversionPayload = {
  mode: "create" | "edit";
  action: SaveAction;
  ruleId: string | null;
  targetValues: TargetValues;

  subjectCalculationMode: SubjectCalculationMode;
  integratedSelectionMode: IntegratedSelectionMode;
  integratedTotalReflectionCount: string;
  integratedMaxCareerReflectionCount: string;
  integratedMaxPerSubjectReflectionCount: string;
  integratedKoreanEnglishMathReflectionCount: string;
  integratedKoreanMathReflectionCount: string;

  commonSubjectSelections: Record<string, boolean>;
  commonUseAllSubjects: Record<string, boolean>;
  commonReflectionCounts: Record<string, string>;
  commonWeights: Record<string, string>;
  commonWeightMode: CommonWeightMode;
  commonRankWeights: Record<string, string>;
  commonSelectionMode: CommonSelectionMode;
  commonTopReflectionCount: string;
  commonMaxPerSubjectReflectionCount: string;

  gradeScoreMap: Record<string, string>;

  careerSubjectSelections: CareerSubjectSelections;
  careerUseAllSubjects: CareerUseAllSubjects;
  careerReflectionCounts: CareerReflectionCounts;
  careerSelectionMode: CareerSelectionMode;
  careerTopReflectionCount: string;
  careerAchievementScores: Record<string, string>;
  careerAchievementFormulaName: string;
  careerAchievementFormulaBody: string;
  careerAchievementScoreMode: CareerAchievementScoreMode;
  careerAchievementAutoGradeMode: CareerAchievementAutoGradeMode;
  careerAchievementAutoGradeRatios: CareerAchievementAutoGradeRatios;
  achievementRatioScoreRows: AchievementRatioScoreRow[];

  attendanceRows: AttendanceRow[];

  formulaName: string;
  formulaBody: string;
  formulaMemo: string;

  scoreTableBinding: ScoreTableBindingPayload;
  scoreTableRows: ScoreTableRowPayload[];
  scoreTablePayloadProvided: boolean;

  applyCustomCommonFormula: boolean;
  commonCustomFormulaBody: string;

  socialScienceSelectionMode: SocialScienceSelectionMode;
  careerSocialScienceSelectionMode: CareerSocialScienceSelectionMode;
  includeSecondForeignLanguageInEnglish: boolean;
  includeKoreanHistoryInSocial: boolean;
  includeKoreanHistoryInSocialScience: boolean;
  includeKoreanHistoryInSocialWhenBestGroup: boolean;

  switches: {
    applyUnitWeight: boolean;
    applyCommonWeight: boolean;
    applyConvertedScore: boolean;
    includeCommonGeneralSubjects: boolean;
    includeCommonSubjects: boolean;
    includeRegularElectiveSubjects: boolean;
    includeCareerSubjects: boolean;
    includeCareerSelectionSubjects: boolean;
    includeSpecializedSubjects: boolean;
    applyCareerBonus: boolean;
    includeAttendance: boolean;
    careerMissingSubjectScoreAsZero: boolean;
  };

  testScoreLink: {
    testSetId: string | null;
    testSetName: string;
    rowCount: number;
    attendanceIncluded: boolean;
  };

  calculatedSummary: {
    commonScore: string;
    careerContributionScore: string;
    attendanceScore: string;
    finalScore: string;
  };
};

type ApiSuccessResponse = {
  success: true;
  message: string;
  data: {
    ruleId: string;
    mode: "create" | "edit";
    action: SaveAction;
    status: "draft" | "review_requested" | "active" | "inactive";
    savedAt: string;
    targetValues: TargetValues;
  };
};

type ApiErrorResponse = {
  success: false;
  message: string;
  fieldErrors?: Record<string, string>;
};


type RuleTargetScope = TargetValues;

type RuleCandidate = {
  id: string;
  version: number;
  updatedAt: Date;
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
  rawPayload: Prisma.JsonValue | null;
};

type ActiveRuleCandidateRecord = {
  id: string;
  version: number;
  updatedAt: Date;
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
  rawPayload: Prisma.JsonValue | null;
};

type AffectedAdmissionResultRow = {
  id: string;
  region: string;
  universityName: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
};

type StudentGradeForRecalculation = {
  academicTermLabel: string;
  subjectGroupSnapshot: string;
  completionTypeSnapshot: string | null;
  subjectName: string;
  credits: number | null;
  rawScore: number | null;
  averageScore: number | null;
  standardDeviation: number | null;
  achievement: string | null;
  grade: number | null;
  schoolYear: number | null;
  semester: number | null;
};

type StudentAttendanceForRecalculation = {
  includeAttendance: boolean;
  absence: number | null;
  lateness: number | null;
  earlyLeave: number | null;
  outing: number | null;
} | null;

type UniversityConversionCalculationInput = Parameters<
  typeof calculateUniversityConversionSummaryFromTestSet
>[0];

type UniversityConversionCalculationPayload =
  UniversityConversionCalculationInput["payload"];
type UniversityConversionCalculationAttendance =
  UniversityConversionCalculationInput["attendance"];

type BulkRecalculationSummary = {
  affectedAdmissionResultCount: number;
  affectedStudentCount: number;
  updatedCount: number;
  clearedCount: number;
  noLockedRecordCount: number;
  noRuleCount: number;
  invalidPayloadCount: number;
  zeroOrEmptyScoreCount: number;
  errorCount: number;
};

type PersistUniversityConversionRuleResult = ApiSuccessResponse["data"] & {
  activatedRuleId: string | null;
  affectedScopes: TargetValues[];
};

type ApiListItem = {
  ruleId: string;
  ruleGroupKey: string;
  version: number;
  previousRuleId: string | null;
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
  mode: "create" | "edit";
  action: SaveAction;
  status: "draft" | "review_requested" | "active" | "inactive";
  isActive: boolean;
  linkedTestSetId: string | null;
  linkedTestSetName: string | null;
  linkedTestRowCount: number;
  attendanceIncluded: boolean;
  calculatedFinalScore: number | null;
  createdAt: string;
  updatedAt: string;
  activatedAt: string | null;
};

type ApiRuleDetail = {
  ruleId: string;
  ruleGroupKey: string;
  version: number;
  previousRuleId: string | null;
  mode: "create" | "edit";
  action: SaveAction;
  status: "draft" | "review_requested" | "active" | "inactive";
  isActive: boolean;

  targetValues: TargetValues;

  subjectCalculationMode: SubjectCalculationMode;
  integratedSelectionMode: IntegratedSelectionMode;
  integratedTotalReflectionCount: string;
  integratedMaxCareerReflectionCount: string;
  integratedMaxPerSubjectReflectionCount: string;
  integratedKoreanEnglishMathReflectionCount: string;
  integratedKoreanMathReflectionCount: string;

  commonSubjectSelections: Record<string, boolean>;
  commonUseAllSubjects: Record<string, boolean>;
  commonReflectionCounts: Record<string, string>;
  commonWeights: Record<string, string>;
  commonWeightMode: CommonWeightMode;
  commonRankWeights: Record<string, string>;
  commonSelectionMode: CommonSelectionMode;
  commonTopReflectionCount: string;
  commonMaxPerSubjectReflectionCount: string;

  gradeScoreMap: Record<string, string>;

  careerSubjectSelections: CareerSubjectSelections;
  careerUseAllSubjects: CareerUseAllSubjects;
  careerReflectionCounts: CareerReflectionCounts;
  careerSelectionMode: CareerSelectionMode;
  careerTopReflectionCount: string;
  careerAchievementScores: Record<string, string>;
  careerAchievementFormulaName: string;
  careerAchievementFormulaBody: string;
  careerAchievementScoreMode: CareerAchievementScoreMode;
  careerAchievementAutoGradeMode: CareerAchievementAutoGradeMode;
  careerAchievementAutoGradeRatios: CareerAchievementAutoGradeRatios;
  achievementRatioScoreRows: AchievementRatioScoreRow[];

  attendanceRows: AttendanceRow[];

  formulaName: string;
  formulaBody: string;
  formulaMemo: string;

  scoreTableBinding: ScoreTableBindingPayload;
  scoreTableRows: ScoreTableRowPayload[];

  applyCustomCommonFormula: boolean;
  commonCustomFormulaBody: string;

  socialScienceSelectionMode: SocialScienceSelectionMode;
  careerSocialScienceSelectionMode: CareerSocialScienceSelectionMode;
  includeSecondForeignLanguageInEnglish: boolean;
  includeKoreanHistoryInSocial: boolean;
  includeKoreanHistoryInSocialScience: boolean;
  includeKoreanHistoryInSocialWhenBestGroup: boolean;

  switches: {
    applyUnitWeight: boolean;
    applyCommonWeight: boolean;
    applyConvertedScore: boolean;
    includeCommonGeneralSubjects: boolean;
    includeCommonSubjects: boolean;
    includeRegularElectiveSubjects: boolean;
    includeCareerSubjects: boolean;
    includeCareerSelectionSubjects: boolean;
    includeSpecializedSubjects: boolean;
    applyCareerBonus: boolean;
    includeAttendance: boolean;
    careerMissingSubjectScoreAsZero: boolean;
  };

  testScoreLink: {
    testSetId: string | null;
    testSetName: string;
    rowCount: number;
    attendanceIncluded: boolean;
  };

  calculatedSummary: {
    commonScore: string;
    careerContributionScore: string;
    attendanceScore: string;
    finalScore: string;
  };

  createdAt: string;
  updatedAt: string;
  draftSavedAt: string | null;
  reviewRequestedAt: string | null;
  activatedAt: string | null;
};

type CalculatedSummaryNumbers = {
  commonScore: number;
  careerContributionScore: number;
  attendanceScore: number;
  finalScore: number;
};

const CAREER_SUBJECT_KEYS: CareerSubjectKey[] = [
  "국어",
  "수학",
  "영어",
  "사회",
  "과학",
  "기타과목",
];

const COMMON_RANK_WEIGHT_KEYS = Array.from({ length: 8 }, (_, index) =>
  String(index + 1)
);

const DEFAULT_SUBJECT_CALCULATION_MODE: SubjectCalculationMode =
  "separate_weighted";

const DEFAULT_INTEGRATED_SELECTION_MODE: IntegratedSelectionMode =
  "count_limit";

const DEFAULT_INTEGRATED_TOTAL_REFLECTION_COUNT = "12";
const DEFAULT_INTEGRATED_MAX_CAREER_REFLECTION_COUNT = "0";
const DEFAULT_INTEGRATED_MAX_PER_SUBJECT_REFLECTION_COUNT = "0";
const DEFAULT_INTEGRATED_KOREAN_ENGLISH_MATH_REFLECTION_COUNT = "0";
const DEFAULT_INTEGRATED_KOREAN_MATH_REFLECTION_COUNT = "0";

const INTEGRATED_TOTAL_REFLECTION_COUNT_ERROR =
  "통합 선발형에서 과목수 제한 반영을 선택한 경우 전체 반영과목수에 1 이상 숫자 또는 '전과목'을 입력해 주세요.";
const INTEGRATED_MAX_CAREER_REFLECTION_COUNT_ERROR =
  "진로선택/전문교과 최대 과목수는 전체 반영과목수보다 클 수 없습니다.";
const INTEGRATED_KOREAN_ENGLISH_MATH_REFLECTION_COUNT_ERROR =
  "국어·영어·수학 전체 상위 반영 과목수는 전체 반영과목수보다 클 수 없습니다.";
const INTEGRATED_KOREAN_MATH_REFLECTION_COUNT_ERROR =
  "국어·수학 전체 상위 반영 과목수는 전체 반영과목수보다 클 수 없습니다.";
const INTEGRATED_MAX_PER_SUBJECT_REFLECTION_COUNT_ERROR =
  "공통/일반선택 교과별 최대 반영 과목수 설정으로는 공통/일반선택 배정 과목수를 채울 수 없습니다. 선택 교과 수를 늘리거나 교과별 최대 반영 과목수를 높여 주세요.";
const DEFAULT_COMMON_SELECTION_MODE: CommonSelectionMode =
  "per_subject_count";
const DEFAULT_COMMON_WEIGHT_MODE: CommonWeightMode = "by_subject";
const DEFAULT_COMMON_TOP_REFLECTION_COUNT = "3";
const DEFAULT_COMMON_MAX_PER_SUBJECT_REFLECTION_COUNT = "0";
const DEFAULT_CAREER_SELECTION_MODE: CareerSelectionMode =
  "per_subject_count";
const DEFAULT_CAREER_TOP_REFLECTION_COUNT = "3";
const DEFAULT_SCORE_TABLE_BINDING: ScoreTableBindingPayload = {
  applyMode: "NONE",
  sourceMetric: "INTEGRATED_AVERAGE_SCORE",
  baseColumn: "SCORE_1000",
};

const DEFAULT_INCLUDE_COMMON_GENERAL_SUBJECTS = true;
const DEFAULT_INCLUDE_COMMON_SUBJECTS = true;
const DEFAULT_INCLUDE_REGULAR_ELECTIVE_SUBJECTS = true;
const DEFAULT_INCLUDE_CAREER_SELECTION_SUBJECTS = true;
const DEFAULT_INCLUDE_SPECIALIZED_SUBJECTS = true;
const DEFAULT_CAREER_MISSING_SUBJECT_SCORE_AS_ZERO = false;
const DEFAULT_CAREER_SOCIAL_SCIENCE_SELECTION_MODE: CareerSocialScienceSelectionMode =
  "separate";
const DEFAULT_CAREER_ACHIEVEMENT_AUTO_GRADE_MODE: CareerAchievementAutoGradeMode =
  "manual";
const INITIAL_CAREER_ACHIEVEMENT_AUTO_GRADE_RATIOS: CareerAchievementAutoGradeRatios = {
  A: "",
  B: "",
  C: "",
};

const DEFAULT_CAREER_SUBJECT_SELECTIONS: CareerSubjectSelections = {
  국어: false,
  수학: false,
  영어: false,
  사회: false,
  과학: false,
  기타과목: false,
};

const DEFAULT_CAREER_USE_ALL_SUBJECTS: CareerUseAllSubjects = {
  국어: false,
  수학: false,
  영어: false,
  사회: false,
  과학: false,
  기타과목: false,
};

const DEFAULT_CAREER_REFLECTION_COUNTS: CareerReflectionCounts = {
  국어: "1",
  수학: "1",
  영어: "1",
  사회: "1",
  과학: "1",
  기타과목: "1",
};

const FINAL_FORMULA_TOKEN_ALIASES: Record<
  FinalFormulaValueKey,
  readonly string[]
> = {
  commonScore: [
    "통합 교과 반영점수",
    "통합교과 반영점수",
    "통합 과목 반영점수",
    "통합과목 반영점수",
    "통합 반영점수",
    "통합반영점수",
    "공통/일반선택 반영점수",
    "공통/일반선택반영점수",
    "공통교과 반영점수",
    "공통교과반영점수",
    "공통과목 반영점수",
    "공통과목반영점수",
  ],
  careerScore: [
    "진로선택/전문교과 반영점수",
    "진로선택/전문교과반영점수",
    "진로/전문교과 반영점수",
    "진로/전문교과반영점수",
    "진로선택 반영점수",
    "진로선택반영점수",
    "전문교과 반영점수",
    "전문교과반영점수",
  ],
  attendanceScore: ["출결 반영점수", "출결반영점수"],
  creditSum: [
    "이수학점 합",
    "이수학점합",
    "이수단위 합",
    "이수단위합",
    "반영 교과 이수학점 합",
    "반영교과이수학점합",
    "반영 교과의 이수학점 합",
    "반영교과의이수학점합",
    "반영 교과 이수단위 합",
    "반영교과이수단위합",
    "반영 교과의 이수단위 합",
    "반영교과의이수단위합",
    "반영 과목의 이수학점 합",
    "반영과목의이수학점합",
    "반영 과목의 이수단위 합",
    "반영과목의이수단위합",
  ],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isJsonObject(
  value: Prisma.JsonValue | null | undefined
): value is Prisma.JsonObject {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function toStringValue(value: unknown) {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}


const RULE_SPECIFICITY_PRIORITY_KEYS = [
  "recruitmentUnit",
  "collegeName",
  "admissionName",
  "track",
] as const;

const BULK_RECALC_USER_BATCH_SIZE = 20;

function hasText(value: unknown): boolean {
  return toText(value).length > 0;
}

function normalizeCompareText(value: unknown): string {
  return toStringValue(value).replace(/\s+/g, "").toLowerCase();
}

function isSchoolRecordAdmission(
  admissionType: string | null | undefined,
  admissionName: string | null | undefined
): boolean {
  const merged = `${toStringValue(admissionType)}${toStringValue(
    admissionName
  )}`.replace(/\s+/g, "");

  return merged.includes("교과");
}

function matchesRuleAdmissionContext(
  candidateAdmissionType: string | null | undefined,
  candidateAdmissionName: string | null | undefined,
  targetAdmissionType: string | null | undefined,
  targetAdmissionName: string | null | undefined
): boolean {
  const candidateAdmissionTypeText = normalizeCompareText(candidateAdmissionType);
  const targetAdmissionTypeText = normalizeCompareText(targetAdmissionType);

  if (!candidateAdmissionTypeText) {
    return true;
  }

  if (candidateAdmissionTypeText === targetAdmissionTypeText) {
    return true;
  }

  const candidateIsSchoolRecord = isSchoolRecordAdmission(
    candidateAdmissionType,
    candidateAdmissionName
  );
  const targetIsSchoolRecord = isSchoolRecordAdmission(
    targetAdmissionType,
    targetAdmissionName
  );

  if (candidateIsSchoolRecord && targetIsSchoolRecord) {
    return true;
  }

  return false;
}

function matchesRuleToTarget(rule: RuleCandidate, target: RuleTargetScope): boolean {
  if (normalizeCompareText(rule.region) !== normalizeCompareText(target.region)) {
    return false;
  }

  if (
    normalizeCompareText(rule.university) !==
    normalizeCompareText(target.university)
  ) {
    return false;
  }

  if (
    !matchesRuleAdmissionContext(
      rule.admissionType,
      rule.admissionName,
      target.admissionType,
      target.admissionName
    )
  ) {
    return false;
  }

  const optionalKeys: Array<
    keyof Pick<
      RuleTargetScope,
      "admissionName" | "track" | "collegeName" | "recruitmentUnit"
    >
  > = ["admissionName", "track", "collegeName", "recruitmentUnit"];

  for (const key of optionalKeys) {
    const ruleValue = normalizeCompareText(rule[key]);
    const targetValue = normalizeCompareText(target[key]);

    if (ruleValue && targetValue && ruleValue !== targetValue) {
      return false;
    }
  }

  return true;
}

function getRuleSpecificityTuple(rule: RuleCandidate): number[] {
  return RULE_SPECIFICITY_PRIORITY_KEYS.map((key) =>
    hasText(rule[key]) ? 1 : 0
  );
}

function compareRulesBySpecificity(a: RuleCandidate, b: RuleCandidate): number {
  const tupleA = getRuleSpecificityTuple(a);
  const tupleB = getRuleSpecificityTuple(b);

  for (let index = 0; index < tupleA.length; index += 1) {
    if (tupleA[index] !== tupleB[index]) {
      return tupleB[index] - tupleA[index];
    }
  }

  const updatedAtDiff = b.updatedAt.getTime() - a.updatedAt.getTime();
  if (updatedAtDiff !== 0) {
    return updatedAtDiff;
  }

  return b.version - a.version;
}

function extractCalculatedScore(summary: unknown): number | null {
  if (!summary || typeof summary !== "object") {
    return null;
  }

  const candidate = summary as Record<string, unknown>;
  const values = [candidate.finalScore, candidate.convertedScore, candidate.totalScore];

  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === "string") {
      const parsed = Number(value.replace(/,/g, "").trim());
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }

  return null;
}

function mapStudentGradeToCalculationRow(grade: StudentGradeForRecalculation) {
  return {
    academicTermLabel: grade.academicTermLabel || null,
    subjectGroupSnapshot: grade.subjectGroupSnapshot || null,
    completionTypeSnapshot: grade.completionTypeSnapshot || null,
    subjectName: grade.subjectName || null,
    credits: grade.credits ?? null,
    rawScore: grade.rawScore ?? null,
    averageScore: grade.averageScore ?? null,
    standardDeviation: grade.standardDeviation ?? null,
    achievement: grade.achievement ?? null,
    grade: grade.grade ?? null,
    schoolYear: grade.schoolYear ?? null,
    semester: grade.semester ?? null,
  };
}

function mapAttendanceToCalculationInput(
  attendance: StudentAttendanceForRecalculation
): UniversityConversionCalculationAttendance {
  if (!attendance) {
    return null;
  }

  return {
    absenceDays: attendance.absence != null ? String(attendance.absence) : "",
    lateness: attendance.lateness != null ? String(attendance.lateness) : "",
    earlyLeave: attendance.earlyLeave != null ? String(attendance.earlyLeave) : "",
    outing: attendance.outing != null ? String(attendance.outing) : "",
  };
}

function hasAttendanceCalculationValues(
  attendance: UniversityConversionCalculationAttendance
): boolean {
  if (!attendance) {
    return false;
  }

  return [
    attendance.absenceDays,
    attendance.lateness,
    attendance.earlyLeave,
    attendance.outing,
  ].some((value) => {
    if (typeof value === "string") {
      return value.trim().length > 0;
    }

    return value != null;
  });
}

async function resolveLinkedTestSetAttendanceForCalculation(
  db: Prisma.TransactionClient | typeof prisma,
  linkedTestSet: LinkedTestSetRecord | null
): Promise<UniversityConversionCalculationAttendance> {
  if (!linkedTestSet) {
    return null;
  }

  if (hasAttendanceCalculationValues(linkedTestSet.attendance)) {
    return linkedTestSet.attendance;
  }

  const fallbackAttendance = await db.studentRecordAttendance.findUnique({
    where: {
      userId: linkedTestSet.userId,
    },
    select: {
      includeAttendance: true,
      absence: true,
      lateness: true,
      earlyLeave: true,
      outing: true,
    },
  });

  const mappedFallbackAttendance = mapAttendanceToCalculationInput(fallbackAttendance);

  return hasAttendanceCalculationValues(mappedFallbackAttendance)
    ? mappedFallbackAttendance
    : linkedTestSet.attendance;
}

function buildAffectedScopeKey(scope: TargetValues): string {
  return [
    scope.region,
    scope.university,
    scope.admissionType,
    scope.admissionName,
    scope.track,
    scope.collegeName,
    scope.recruitmentUnit,
  ]
    .map((value) => normalizeCompareText(value))
    .join("__");
}

function dedupeAffectedScopes(scopes: TargetValues[]): TargetValues[] {
  const map = new Map<string, TargetValues>();

  for (const scope of scopes) {
    const normalizedScope: TargetValues = {
      region: toText(scope.region),
      university: toText(scope.university),
      admissionType: toText(scope.admissionType),
      admissionName: toText(scope.admissionName),
      track: toText(scope.track),
      collegeName: toText(scope.collegeName),
      recruitmentUnit: toText(scope.recruitmentUnit),
    };

    if (!hasText(normalizedScope.region) || !hasText(normalizedScope.university)) {
      continue;
    }

    map.set(buildAffectedScopeKey(normalizedScope), normalizedScope);
  }

  return Array.from(map.values());
}

function buildAdmissionResultWhereForScope(
  scope: TargetValues
): Prisma.AdmissionResultWhereInput {
  const andFilters: Prisma.AdmissionResultWhereInput[] = [
    { isActive: true },
    { region: toText(scope.region) },
    { universityName: toText(scope.university) },
  ];

  if (hasText(scope.admissionType)) {
    andFilters.push({ admissionType: toText(scope.admissionType) });
  }

  if (hasText(scope.admissionName)) {
    andFilters.push({ admissionName: toText(scope.admissionName) });
  }

  if (hasText(scope.track)) {
    andFilters.push({ track: toText(scope.track) });
  }

  if (hasText(scope.collegeName)) {
    andFilters.push({ collegeName: toText(scope.collegeName) });
  }

  if (hasText(scope.recruitmentUnit)) {
    andFilters.push({ recruitmentUnit: toText(scope.recruitmentUnit) });
  }

  return { AND: andFilters };
}

function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  if (chunkSize <= 0) {
    return [items];
  }

  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }
  return chunks;
}

async function clearStoredConvertedScores(
  userId: string,
  admissionResultIds: string[]
): Promise<number> {
  if (admissionResultIds.length === 0) {
    return 0;
  }

  const result = await prisma.studentAdmissionAnalysisResult.deleteMany({
    where: {
      userId,
      admissionResultId: {
        in: admissionResultIds,
      },
    },
  });

  return result.count;
}

async function recalculateAffectedScoresForUser(params: {
  userId: string;
  affectedRows: AffectedAdmissionResultRow[];
  activeRuleCandidates: RuleCandidate[];
}): Promise<Omit<BulkRecalculationSummary, "affectedAdmissionResultCount" | "affectedStudentCount">> {
  const { userId, affectedRows, activeRuleCandidates } = params;

  const emptySummary = {
    updatedCount: 0,
    clearedCount: 0,
    noLockedRecordCount: 0,
    noRuleCount: 0,
    invalidPayloadCount: 0,
    zeroOrEmptyScoreCount: 0,
    errorCount: 0,
  };

  if (affectedRows.length === 0) {
    return emptySummary;
  }

  const [lockedSubmission, attendance] = await Promise.all([
    prisma.studentRecordSubmission.findFirst({
      where: {
        userId,
        isLocked: true,
      },
      orderBy: [
        { finalizedAt: "desc" },
        { updatedAt: "desc" },
        { createdAt: "desc" },
      ],
      select: {
        grades: {
          orderBy: [
            { schoolYear: "asc" },
            { semester: "asc" },
            { subjectName: "asc" },
          ],
          select: {
            academicTermLabel: true,
            subjectGroupSnapshot: true,
            completionTypeSnapshot: true,
            subjectName: true,
            credits: true,
            rawScore: true,
            averageScore: true,
            standardDeviation: true,
            achievement: true,
            grade: true,
            schoolYear: true,
            semester: true,
          },
        },
      },
    }),
    prisma.studentRecordAttendance.findUnique({
      where: { userId },
      select: {
        includeAttendance: true,
        absence: true,
        lateness: true,
        earlyLeave: true,
        outing: true,
      },
    }),
  ]);

  if (!lockedSubmission || lockedSubmission.grades.length === 0) {
    return {
      ...emptySummary,
      clearedCount: await clearStoredConvertedScores(
        userId,
        affectedRows.map((row) => row.id)
      ),
      noLockedRecordCount: affectedRows.length,
    };
  }

  const attendanceInput = mapAttendanceToCalculationInput(attendance);
  const scoreRows = lockedSubmission.grades.map(mapStudentGradeToCalculationRow);
  const summary = { ...emptySummary };

  for (const row of affectedRows) {
    const targetScope: RuleTargetScope = {
      region: row.region,
      university: row.universityName,
      admissionType: row.admissionType,
      admissionName: row.admissionName,
      track: row.track,
      collegeName: row.collegeName,
      recruitmentUnit: row.recruitmentUnit,
    };

    const matchedRule =
      activeRuleCandidates
        .filter((rule) => matchesRuleToTarget(rule, targetScope))
        .sort(compareRulesBySpecificity)[0] ?? null;

    if (!matchedRule) {
      summary.noRuleCount += 1;
      summary.clearedCount += await clearStoredConvertedScores(userId, [row.id]);
      continue;
    }

    if (!isJsonObject(matchedRule.rawPayload)) {
      summary.invalidPayloadCount += 1;
      summary.clearedCount += await clearStoredConvertedScores(userId, [row.id]);
      continue;
    }

    try {
      const calculated = calculateUniversityConversionSummaryFromTestSet({
        payload: matchedRule.rawPayload as UniversityConversionCalculationPayload,
        scoreRows,
        attendance: attendanceInput,
      });

      const convertedScore = extractCalculatedScore(calculated);

      if (convertedScore == null || !Number.isFinite(convertedScore)) {
        summary.zeroOrEmptyScoreCount += 1;
        summary.clearedCount += await clearStoredConvertedScores(userId, [row.id]);
        continue;
      }

      await prisma.studentAdmissionAnalysisResult.upsert({
        where: {
          userId_admissionResultId: {
            userId,
            admissionResultId: row.id,
          },
        },
        update: {
          convertedScore,
          supportLevel: null,
          calculatedAt: new Date(),
          calculationMemo: `RULE:${matchedRule.id}`,
        },
        create: {
          userId,
          admissionResultId: row.id,
          convertedScore,
          supportLevel: null,
          calculatedAt: new Date(),
          calculationMemo: `RULE:${matchedRule.id}`,
        },
      });

      summary.updatedCount += 1;
    } catch (error) {
      summary.errorCount += 1;
      summary.clearedCount += await clearStoredConvertedScores(userId, [row.id]);
      console.error(
        "[admin/university-conversion] failed to recalculate converted score",
        {
          userId,
          admissionResultId: row.id,
          ruleId: matchedRule.id,
          error,
        }
      );
    }
  }

  return summary;
}

async function recalculateStudentAdmissionAnalysesForActivatedRule(
  scopes: TargetValues[]
): Promise<BulkRecalculationSummary> {
  const dedupedScopes = dedupeAffectedScopes(scopes);

  if (dedupedScopes.length === 0) {
    return {
      affectedAdmissionResultCount: 0,
      affectedStudentCount: 0,
      updatedCount: 0,
      clearedCount: 0,
      noLockedRecordCount: 0,
      noRuleCount: 0,
      invalidPayloadCount: 0,
      zeroOrEmptyScoreCount: 0,
      errorCount: 0,
    };
  }

  const affectedAdmissionRows = await prisma.admissionResult.findMany({
    where: {
      OR: dedupedScopes.map((scope) => buildAdmissionResultWhereForScope(scope)),
    },
    select: {
      id: true,
      region: true,
      universityName: true,
      admissionType: true,
      admissionName: true,
      track: true,
      collegeName: true,
      recruitmentUnit: true,
    },
  });

  const schoolRecordRows = affectedAdmissionRows.filter((row) =>
    isSchoolRecordAdmission(row.admissionType, row.admissionName)
  );

  if (schoolRecordRows.length === 0) {
    return {
      affectedAdmissionResultCount: 0,
      affectedStudentCount: 0,
      updatedCount: 0,
      clearedCount: 0,
      noLockedRecordCount: 0,
      noRuleCount: 0,
      invalidPayloadCount: 0,
      zeroOrEmptyScoreCount: 0,
      errorCount: 0,
    };
  }

  const affectedAdmissionResultIds = schoolRecordRows.map((row) => row.id);
  const regionUniversityPairs = Array.from(
    new Map(
      schoolRecordRows.map((row) => [
        `${normalizeCompareText(row.region)}__${normalizeCompareText(
          row.universityName
        )}`,
        {
          region: row.region,
          university: row.universityName,
        },
      ])
    ).values()
  );

  const preClearedResult = await prisma.studentAdmissionAnalysisResult.deleteMany({
    where: {
      admissionResultId: {
        in: affectedAdmissionResultIds,
      },
    },
  });

  const [lockedSubmissionUsers, activeRuleCandidateRecords] = await Promise.all([
    prisma.studentRecordSubmission.findMany({
      where: {
        isLocked: true,
      },
      select: {
        userId: true,
      },
      distinct: ["userId"],
    }),
    prisma.universityConversionRule.findMany({
      where: {
        status: UniversityConversionRuleStatus.ACTIVE,
        isActive: true,
        OR: regionUniversityPairs.map((pair) => ({
          region: pair.region,
          university: pair.university,
        })),
      },
      select: {
        id: true,
        version: true,
        updatedAt: true,
        region: true,
        university: true,
        admissionType: true,
        admissionName: true,
        track: true,
        collegeName: true,
        recruitmentUnit: true,
        rawPayload: true,
      },
    }),
  ]);

  const activeRuleScoreTablePayloadMap = await resolveScoreTablePayloadMapByRuleIds(
    prisma,
    activeRuleCandidateRecords.map((rule) => rule.id)
  );

  const activeRuleCandidates: RuleCandidate[] = activeRuleCandidateRecords.map(
    (rule: ActiveRuleCandidateRecord) => {
      const scoreTablePayload = activeRuleScoreTablePayloadMap.get(rule.id);

      return {
        id: rule.id,
        version: rule.version,
        updatedAt: rule.updatedAt,
        region: rule.region,
        university: rule.university,
        admissionType: rule.admissionType,
        admissionName: rule.admissionName,
        track: rule.track,
        collegeName: rule.collegeName,
        recruitmentUnit: rule.recruitmentUnit,
        rawPayload: scoreTablePayload
          ? {
              ...(isJsonObject(rule.rawPayload) ? rule.rawPayload : {}),
              scoreTableBinding: scoreTablePayload.scoreTableBinding,
              scoreTableRows: scoreTablePayload.scoreTableRows,
            }
          : rule.rawPayload,
      };
    }
  );

  const userIds = Array.from(
    new Set(lockedSubmissionUsers.map((row) => row.userId))
  );

  const summary: BulkRecalculationSummary = {
    affectedAdmissionResultCount: schoolRecordRows.length,
    affectedStudentCount: userIds.length,
    updatedCount: 0,
    clearedCount: preClearedResult.count,
    noLockedRecordCount: 0,
    noRuleCount: 0,
    invalidPayloadCount: 0,
    zeroOrEmptyScoreCount: 0,
    errorCount: 0,
  };

  for (const batch of chunkArray(userIds, BULK_RECALC_USER_BATCH_SIZE)) {
    const batchSummaries = await Promise.all(
      batch.map((userId) =>
        recalculateAffectedScoresForUser({
          userId,
          affectedRows: schoolRecordRows,
          activeRuleCandidates,
        })
      )
    );

    for (const item of batchSummaries) {
      summary.updatedCount += item.updatedCount;
      summary.clearedCount += item.clearedCount;
      summary.noLockedRecordCount += item.noLockedRecordCount;
      summary.noRuleCount += item.noRuleCount;
      summary.invalidPayloadCount += item.invalidPayloadCount;
      summary.zeroOrEmptyScoreCount += item.zeroOrEmptyScoreCount;
      summary.errorCount += item.errorCount;
    }
  }

  return summary;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!isRecord(value)) return false;
  return Object.values(value).every((item) => typeof item === "string");
}

function isBooleanRecord(value: unknown): value is Record<string, boolean> {
  if (!isRecord(value)) return false;
  return Object.values(value).every((item) => typeof item === "boolean");
}

function normalizeStringMap(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return {};
  }

  const next: Record<string, string> = {};

  for (const [key, item] of Object.entries(value)) {
    if (!toText(key)) continue;

    if (typeof item === "string") {
      next[key] = item;
      continue;
    }

    if (typeof item === "number" && Number.isFinite(item)) {
      next[key] = String(item);
    }
  }

  return next;
}

function normalizeCommonRankWeights(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return Object.fromEntries(
      COMMON_RANK_WEIGHT_KEYS.map((rankKey) => [rankKey, ""])
    );
  }

  const next = Object.fromEntries(
    COMMON_RANK_WEIGHT_KEYS.map((rankKey) => [rankKey, ""])
  ) as Record<string, string>;

  for (const rankKey of COMMON_RANK_WEIGHT_KEYS) {
    const item = value[rankKey];
    if (typeof item === "string") {
      next[rankKey] = item;
      continue;
    }
    if (typeof item === "number" && Number.isFinite(item)) {
      next[rankKey] = String(item);
    }
  }

  return next;
}

function normalizeCareerAchievementAutoGradeRatios(
  value: unknown
): CareerAchievementAutoGradeRatios {
  if (!isRecord(value)) {
    return { ...INITIAL_CAREER_ACHIEVEMENT_AUTO_GRADE_RATIOS };
  }

  return {
    A: typeof value.A === "string" ? value.A.trim() : "",
    B: typeof value.B === "string" ? value.B.trim() : "",
    C: typeof value.C === "string" ? value.C.trim() : "",
  };
}

function normalizeBooleanMap(value: unknown): Record<string, boolean> {
  if (!isRecord(value)) {
    return {};
  }

  const next: Record<string, boolean> = {};

  for (const [key, item] of Object.entries(value)) {
    if (!toText(key)) continue;
    if (typeof item === "boolean") {
      next[key] = item;
    }
  }

  return next;
}

function isSubjectCalculationMode(
  value: unknown
): value is SubjectCalculationMode {
  return value === "integrated" || value === "separate_weighted";
}

function isIntegratedSelectionMode(
  value: unknown
): value is IntegratedSelectionMode {
  return value === "count_limit" || value === "all_selected";
}

function isCommonSelectionMode(value: unknown): value is CommonSelectionMode {
  return value === "per_subject_count" || value === "top_n_across_selected_subjects";
}

function isCommonWeightMode(value: unknown): value is CommonWeightMode {
  return value === "by_subject" || value === "by_rank";
}

function isCareerSelectionMode(value: unknown): value is CareerSelectionMode {
  return value === "per_subject_count" || value === "top_n_across_selected_subjects";
}

function isAllSubjectCountValue(value: string | null | undefined) {
  const normalized = toText(value).replace(/\s+/g, "");
  return normalized === "전과목" || normalized === "전체";
}

function getSelectedCommonSubjectCount(
  payload: Pick<SaveUniversityConversionPayload, "commonSubjectSelections">
) {
  return Object.keys(payload.commonSubjectSelections).filter(
    (subject) =>
      toText(subject) && payload.commonSubjectSelections[subject] === true
  ).length;
}

function collectIntegratedSelectionFieldErrors(
  payload: Pick<
    SaveUniversityConversionPayload,
    | "subjectCalculationMode"
    | "integratedSelectionMode"
    | "integratedTotalReflectionCount"
    | "integratedMaxCareerReflectionCount"
    | "integratedMaxPerSubjectReflectionCount"
    | "integratedKoreanEnglishMathReflectionCount"
    | "integratedKoreanMathReflectionCount"
    | "commonSubjectSelections"
  >
) {
  const fieldErrors: Record<string, string> = {};

  if (
    payload.subjectCalculationMode !== "integrated" ||
    payload.integratedSelectionMode !== "count_limit"
  ) {
    return fieldErrors;
  }

  const totalIsAllSubjects = isAllSubjectCountValue(
    payload.integratedTotalReflectionCount
  );
  const totalReflectionCount = parseIntOrDefault(
    payload.integratedTotalReflectionCount,
    0
  );
  const careerMaxReflectionCount = parseIntOrDefault(
    payload.integratedMaxCareerReflectionCount,
    0
  );
  const maxPerSubjectReflectionCount = parseIntOrDefault(
    payload.integratedMaxPerSubjectReflectionCount,
    0
  );
  const koreanEnglishMathReflectionCount = parseIntOrDefault(
    payload.integratedKoreanEnglishMathReflectionCount,
    0
  );
  const koreanMathReflectionCount = parseIntOrDefault(
    payload.integratedKoreanMathReflectionCount,
    0
  );
  const selectedCommonSubjectCount = getSelectedCommonSubjectCount(payload);

  if (!totalIsAllSubjects && totalReflectionCount <= 0) {
    fieldErrors.integratedTotalReflectionCount =
      INTEGRATED_TOTAL_REFLECTION_COUNT_ERROR;
  }

  if (!totalIsAllSubjects && careerMaxReflectionCount > totalReflectionCount) {
    fieldErrors.integratedMaxCareerReflectionCount =
      INTEGRATED_MAX_CAREER_REFLECTION_COUNT_ERROR;
  }

  if (
    !totalIsAllSubjects &&
    koreanEnglishMathReflectionCount > totalReflectionCount
  ) {
    fieldErrors.integratedKoreanEnglishMathReflectionCount =
      INTEGRATED_KOREAN_ENGLISH_MATH_REFLECTION_COUNT_ERROR;
  }

  if (!totalIsAllSubjects && koreanMathReflectionCount > totalReflectionCount) {
    fieldErrors.integratedKoreanMathReflectionCount =
      INTEGRATED_KOREAN_MATH_REFLECTION_COUNT_ERROR;
  }

  if (
    !totalIsAllSubjects &&
    maxPerSubjectReflectionCount > 0 &&
    selectedCommonSubjectCount > 0 &&
    maxPerSubjectReflectionCount * selectedCommonSubjectCount <
      totalReflectionCount - careerMaxReflectionCount
  ) {
    fieldErrors.integratedMaxPerSubjectReflectionCount =
      INTEGRATED_MAX_PER_SUBJECT_REFLECTION_COUNT_ERROR;
  }

  return fieldErrors;
}

function isSocialScienceSelectionMode(
  value: unknown
): value is SocialScienceSelectionMode {
  return value === "combined_subjects" || value === "best_group";
}

function isCareerSocialScienceSelectionMode(
  value: unknown
): value is CareerSocialScienceSelectionMode {
  return value === "separate" || value === "best_group";
}

function createDefaultCareerSubjectSelections(): CareerSubjectSelections {
  return { ...DEFAULT_CAREER_SUBJECT_SELECTIONS };
}

function createDefaultCareerUseAllSubjects(): CareerUseAllSubjects {
  return { ...DEFAULT_CAREER_USE_ALL_SUBJECTS };
}

function createDefaultCareerReflectionCounts(): CareerReflectionCounts {
  return { ...DEFAULT_CAREER_REFLECTION_COUNTS };
}

function hasEnabledCommonInclusionSwitches(switches: {
  includeCommonSubjects: boolean;
  includeRegularElectiveSubjects: boolean;
}) {
  return (
    switches.includeCommonSubjects || switches.includeRegularElectiveSubjects
  );
}

function hasEnabledCareerInclusionSwitches(switches: {
  includeCareerSelectionSubjects: boolean;
  includeSpecializedSubjects: boolean;
}) {
  return (
    switches.includeCareerSelectionSubjects || switches.includeSpecializedSubjects
  );
}

function normalizeCareerSubjectSelections(
  value: unknown,
  fallback?: Partial<CareerSubjectSelections>
): CareerSubjectSelections {
  const next = {
    ...createDefaultCareerSubjectSelections(),
    ...(fallback ?? {}),
  };

  if (!isBooleanRecord(value)) {
    return next;
  }

  for (const key of CAREER_SUBJECT_KEYS) {
    if (typeof value[key] === "boolean") {
      next[key] = value[key];
    }
  }

  return next;
}

function normalizeCareerUseAllSubjects(
  value: unknown,
  fallback?: Partial<CareerUseAllSubjects>
): CareerUseAllSubjects {
  const next = {
    ...createDefaultCareerUseAllSubjects(),
    ...(fallback ?? {}),
  };

  if (!isBooleanRecord(value)) {
    return next;
  }

  for (const key of CAREER_SUBJECT_KEYS) {
    if (typeof value[key] === "boolean") {
      next[key] = value[key];
    }
  }

  return next;
}

function normalizeCareerReflectionCounts(
  value: unknown,
  fallback?: Partial<CareerReflectionCounts>
): CareerReflectionCounts {
  const next = {
    ...createDefaultCareerReflectionCounts(),
    ...(fallback ?? {}),
  };

  if (!isRecord(value)) {
    return next;
  }

  for (const key of CAREER_SUBJECT_KEYS) {
    const item = value[key];
    if (typeof item === "string") {
      next[key] = item;
    } else if (typeof item === "number" && Number.isFinite(item)) {
      next[key] = String(item);
    }
  }

  return next;
}

function normalizeAttendanceRows(value: unknown): AttendanceRow[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const rows: AttendanceRow[] = [];

  for (const item of value) {
    if (!isRecord(item)) continue;

    const labelType = item.labelType;
    if (
      labelType !== "fixed" &&
      labelType !== "range" &&
      labelType !== "above"
    ) {
      continue;
    }

    const id = toText(item.id);
    const score = toStringValue(item.score);

    if (!id || !score) {
      continue;
    }

    rows.push({
      id,
      labelType,
      label: toText(item.label) || undefined,
      upper: toStringValue(item.upper) || undefined,
      lower: toStringValue(item.lower) || undefined,
      score,
    });
  }

  return rows;
}

function parseNumber(value: string | null | undefined) {
  if (!value) return null;
  const cleaned = value.replace(/,/g, "").trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseFloatOrDefault(value: string | null | undefined, fallback = 0) {
  const parsed = parseNumber(value ?? "");
  return parsed ?? fallback;
}

function parseIntOrDefault(value: string | null | undefined, fallback = 0) {
  const parsed = parseNumber(value ?? "");
  if (parsed == null) return fallback;
  return Math.max(0, Math.floor(parsed));
}

function parseFloatLike(value: unknown, fallback = 0) {
  return parseFloatOrDefault(toStringValue(value), fallback);
}

function parseIntLike(value: unknown, fallback = 0) {
  return parseIntOrDefault(toStringValue(value), fallback);
}

function normalizeOptionalText(value: string | null | undefined) {
  const text = toText(value);
  return text || null;
}

function parseOptionalNumberValue(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    const normalized = value.replace(/,/g, "").trim();
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  if (value && typeof value === "object" && "toString" in value) {
    const parsed = Number(String((value as { toString(): string }).toString()).trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function normalizeScoreTableBinding(value: unknown): ScoreTableBindingPayload {
  if (!isRecord(value)) {
    return { ...DEFAULT_SCORE_TABLE_BINDING };
  }

  const applyMode: ScoreTableApplyMode =
    value.applyMode === "INTEGRATED_AVERAGE_TO_BASE_SCORE"
      ? "INTEGRATED_AVERAGE_TO_BASE_SCORE"
      : "NONE";

  const sourceMetric: ScoreTableSourceMetric =
    value.sourceMetric === "COMMON_SCORE"
      ? "COMMON_SCORE"
      : "INTEGRATED_AVERAGE_SCORE";
  const baseColumn: ScoreTableBaseColumn =
    value.baseColumn === "SCORE_700" ||
    value.baseColumn === "SCORE_400" ||
    value.baseColumn === "SCORE_200" ||
    value.baseColumn === "SCORE_150"
      ? value.baseColumn
      : "SCORE_1000";

  return {
    applyMode,
    sourceMetric,
    baseColumn,
  };
}

function normalizeScoreTableRows(value: unknown): ScoreTableRowPayload[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((row) => isRecord(row))
    .map((row) => {
      const minScore = parseOptionalNumberValue(row.minScore);
      const maxScore = parseOptionalNumberValue(row.maxScore);
      const finalGrade = parseOptionalNumberValue(row.finalGrade);
      const score1000 = parseOptionalNumberValue(row.score1000);
      const score700 = parseOptionalNumberValue(row.score700);
      const score400 = parseOptionalNumberValue(row.score400);
      const score200 = parseOptionalNumberValue(row.score200);
      const score150 = parseOptionalNumberValue(row.score150);
      const sortOrder = parseOptionalNumberValue(row.sortOrder);

      if (
        minScore == null ||
        maxScore == null ||
        finalGrade == null ||
        score1000 == null ||
        score700 == null ||
        score400 == null ||
        score200 == null ||
        score150 == null ||
        sortOrder == null
      ) {
        return null;
      }

      return {
        minScore,
        maxScore,
        finalGrade,
        score1000,
        score700,
        score400,
        score200,
        score150,
        sortOrder: Math.trunc(sortOrder),
      } satisfies ScoreTableRowPayload;
    })
    .filter((row): row is ScoreTableRowPayload => row != null)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

const scoreTableBindingRelationInclude = {
  scoreTable: {
    include: {
      rows: {
        orderBy: {
          sortOrder: "asc" as const,
        },
      },
    },
  },
} as const;

type ScoreTableRowRecord = {
  minScore: Prisma.Decimal | number | null;
  maxScore: Prisma.Decimal | number | null;
  finalGrade: Prisma.Decimal | number | null;
  score1000: Prisma.Decimal | number | null;
  score700: Prisma.Decimal | number | null;
  score400: Prisma.Decimal | number | null;
  score200: Prisma.Decimal | number | null;
  score150: Prisma.Decimal | number | null;
  sortOrder: number;
};

type UniversityConversionRuleScoreTableBindingRecord = {
  applyMode: string;
  sourceMetric: string;
  baseColumn: string;
  scoreTable: {
    rows: ScoreTableRowRecord[];
  } | null;
};

type ScoreTableBindingDelegate = {
  findUnique(args: {
    where: {
      ruleId: string;
    };
    include: typeof scoreTableBindingRelationInclude;
  }): Promise<UniversityConversionRuleScoreTableBindingRecord | null>;
  findMany(args: {
    where: {
      ruleId: {
        in: string[];
      };
    };
    include: typeof scoreTableBindingRelationInclude;
  }): Promise<UniversityConversionRuleScoreTableBindingRecord[]>;
};

function getPrismaDelegate<T>(
  client: Prisma.TransactionClient | typeof prisma,
  delegateName: string
): T {
  const delegate = (client as unknown as Record<string, unknown>)[delegateName];

  if (!delegate) {
    throw new Error(
      `Prisma Client에 '${delegateName}' 모델이 없습니다. Prisma 스키마 적용 후 prisma generate를 먼저 실행해 주세요.`
    );
  }

  return delegate as T;
}

function mapScoreTableBindingRecordToPayload(
  binding: UniversityConversionRuleScoreTableBindingRecord | null | undefined
): {
  scoreTableBinding: ScoreTableBindingPayload;
  scoreTableRows: ScoreTableRowPayload[];
} {
  if (!binding?.scoreTable) {
    return {
      scoreTableBinding: { ...DEFAULT_SCORE_TABLE_BINDING },
      scoreTableRows: [],
    };
  }

  return {
    scoreTableBinding: {
      applyMode:
        binding.applyMode === "INTEGRATED_AVERAGE_TO_BASE_SCORE"
          ? "INTEGRATED_AVERAGE_TO_BASE_SCORE"
          : "NONE",
      sourceMetric:
        binding.sourceMetric === "COMMON_SCORE"
          ? "COMMON_SCORE"
          : "INTEGRATED_AVERAGE_SCORE",
      baseColumn:
        binding.baseColumn === "SCORE_700" ||
        binding.baseColumn === "SCORE_400" ||
        binding.baseColumn === "SCORE_200" ||
        binding.baseColumn === "SCORE_150"
          ? binding.baseColumn
          : "SCORE_1000",
    },
    scoreTableRows: binding.scoreTable.rows.map((row: ScoreTableRowRecord) => ({
      minScore: parseOptionalNumberValue(row.minScore) ?? 0,
      maxScore: parseOptionalNumberValue(row.maxScore) ?? 0,
      finalGrade: parseOptionalNumberValue(row.finalGrade) ?? 0,
      score1000: parseOptionalNumberValue(row.score1000) ?? 0,
      score700: parseOptionalNumberValue(row.score700) ?? 0,
      score400: parseOptionalNumberValue(row.score400) ?? 0,
      score200: parseOptionalNumberValue(row.score200) ?? 0,
      score150: parseOptionalNumberValue(row.score150) ?? 0,
      sortOrder: row.sortOrder,
    })),
  };
}

function hasScoreTablePayload(payload: {
  scoreTableBinding: ScoreTableBindingPayload;
  scoreTableRows: ScoreTableRowPayload[];
}) {
  return (
    payload.scoreTableBinding.applyMode !== "NONE" &&
    payload.scoreTableRows.length > 0
  );
}

async function resolveScoreTablePayloadByRuleId(
  client: Prisma.TransactionClient | typeof prisma,
  ruleId: string | null | undefined
): Promise<{
  scoreTableBinding: ScoreTableBindingPayload;
  scoreTableRows: ScoreTableRowPayload[];
}> {
  const normalizedRuleId = normalizeOptionalText(ruleId);

  if (!normalizedRuleId) {
    return {
      scoreTableBinding: { ...DEFAULT_SCORE_TABLE_BINDING },
      scoreTableRows: [],
    };
  }

  const scoreTableBindingDelegate = getPrismaDelegate<ScoreTableBindingDelegate>(
    client,
    "universityConversionRuleScoreTableBinding"
  );

  const binding = await scoreTableBindingDelegate.findUnique({
    where: {
      ruleId: normalizedRuleId,
    },
    include: scoreTableBindingRelationInclude,
  });

  return mapScoreTableBindingRecordToPayload(binding);
}

async function resolveScoreTablePayloadMapByRuleIds(
  client: Prisma.TransactionClient | typeof prisma,
  ruleIds: string[]
): Promise<Map<string, { scoreTableBinding: ScoreTableBindingPayload; scoreTableRows: ScoreTableRowPayload[] }>> {
  const normalizedRuleIds = Array.from(
    new Set(ruleIds.map((ruleId) => normalizeOptionalText(ruleId)).filter((ruleId): ruleId is string => Boolean(ruleId)))
  );

  const result = new Map<string, {
    scoreTableBinding: ScoreTableBindingPayload;
    scoreTableRows: ScoreTableRowPayload[];
  }>();

  if (normalizedRuleIds.length === 0) {
    return result;
  }

  const scoreTableBindingDelegate = getPrismaDelegate<ScoreTableBindingDelegate>(
    client,
    "universityConversionRuleScoreTableBinding"
  );

  const bindings = await scoreTableBindingDelegate.findMany({
    where: {
      ruleId: {
        in: normalizedRuleIds,
      },
    },
    include: scoreTableBindingRelationInclude,
  });

  for (const binding of bindings) {
    const bindingRuleId = normalizeOptionalText((binding as unknown as { ruleId?: string }).ruleId);

    if (!bindingRuleId) {
      continue;
    }

    result.set(bindingRuleId, mapScoreTableBindingRecordToPayload(binding));
  }

  return result;
}

function mergeRawPayloadWithScoreTable(
  rawPayload: Prisma.JsonValue | null | undefined,
  binding: UniversityConversionRuleScoreTableBindingRecord | null | undefined
): Prisma.JsonObject | null {
  if (!isJsonObject(rawPayload) && !binding) {
    return null;
  }

  const baseRecord = isJsonObject(rawPayload) ? rawPayload : {};
  const scoreTablePayload = mapScoreTableBindingRecordToPayload(binding);

  return {
    ...baseRecord,
    scoreTableBinding: scoreTablePayload.scoreTableBinding,
    scoreTableRows: scoreTablePayload.scoreTableRows,
  };
}

async function hydratePayloadWithStoredScoreTable(
  client: Prisma.TransactionClient | typeof prisma,
  payload: SaveUniversityConversionPayload
): Promise<SaveUniversityConversionPayload> {
  if (payload.scoreTablePayloadProvided || hasScoreTablePayload(payload)) {
    return payload;
  }

  const resolved = await resolveScoreTablePayloadByRuleId(client, payload.ruleId);

  if (!hasScoreTablePayload(resolved)) {
    return payload;
  }

  return {
    ...payload,
    scoreTableBinding: resolved.scoreTableBinding,
    scoreTableRows: resolved.scoreTableRows,
  };
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function toCalculatedSummaryStrings(
  summary: CalculatedSummaryNumbers
): SaveUniversityConversionPayload["calculatedSummary"] {
  return {
    commonScore: String(summary.commonScore),
    careerContributionScore: String(summary.careerContributionScore),
    attendanceScore: String(summary.attendanceScore),
    finalScore: String(summary.finalScore),
  };
}

function readCalculatedSummaryNumbersFromPayload(
  payload: Pick<SaveUniversityConversionPayload, "calculatedSummary">
): CalculatedSummaryNumbers {
  return {
    commonScore: parseFloatOrDefault(payload.calculatedSummary.commonScore, 0),
    careerContributionScore: parseFloatOrDefault(
      payload.calculatedSummary.careerContributionScore,
      0
    ),
    attendanceScore: parseFloatOrDefault(
      payload.calculatedSummary.attendanceScore,
      0
    ),
    finalScore: parseFloatOrDefault(payload.calculatedSummary.finalScore, 0),
  };
}

function readCalculatedSummaryNumbersFromRuleRecord(rule: {
  calculatedCommonScore: number | null;
  calculatedCareerContributionScore: number | null;
  calculatedAttendanceScore: number | null;
  calculatedFinalScore: number | null;
}): CalculatedSummaryNumbers {
  return {
    commonScore: rule.calculatedCommonScore ?? 0,
    careerContributionScore: rule.calculatedCareerContributionScore ?? 0,
    attendanceScore: rule.calculatedAttendanceScore ?? 0,
    finalScore: rule.calculatedFinalScore ?? 0,
  };
}

function isSameCalculatedSummary(
  left: CalculatedSummaryNumbers,
  right: CalculatedSummaryNumbers,
  epsilon = 1e-9
) {
  return (
    Math.abs(left.commonScore - right.commonScore) <= epsilon &&
    Math.abs(
      left.careerContributionScore - right.careerContributionScore
    ) <= epsilon &&
    Math.abs(left.attendanceScore - right.attendanceScore) <= epsilon &&
    Math.abs(left.finalScore - right.finalScore) <= epsilon
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripSupportedFinalFormulaTokens(formula: string) {
  let expression = toText(formula);

  if (!expression) {
    return "";
  }

  for (const aliases of Object.values(FINAL_FORMULA_TOKEN_ALIASES)) {
    const sortedAliases = [...aliases].sort((a, b) => b.length - a.length);

    for (const token of sortedAliases) {
      const escapedToken = escapeRegExp(token);
      expression = expression.replace(
        new RegExp(`\\{\\s*${escapedToken}\\s*\\}`, "g"),
        "1"
      );
    }

    for (const token of sortedAliases) {
      const escapedToken = escapeRegExp(token);
      expression = expression.replace(new RegExp(escapedToken, "g"), "1");
    }
  }

  return expression.replace(/\s+/g, "");
}

function isValidFinalFormulaSyntax(formula: string) {
  const expression = stripSupportedFinalFormulaTokens(formula);

  if (!expression) {
    return true;
  }

  if (/[{}]/.test(expression)) {
    return false;
  }

  if (/[^0-9+\-*/().]/.test(expression)) {
    return false;
  }

  try {
    Function(`"use strict"; return (${expression});`);
    return true;
  } catch {
    return false;
  }
}

function validateCommonSubjectFields(payload: SaveUniversityConversionPayload) {
  const fieldErrors: Record<string, string> = {};
  const effectiveIncludeCommonSubjects = hasEnabledCommonInclusionSwitches({
    includeCommonSubjects: payload.switches.includeCommonSubjects,
    includeRegularElectiveSubjects:
      payload.switches.includeRegularElectiveSubjects,
  });

  if (!effectiveIncludeCommonSubjects) {
    return fieldErrors;
  }

  const selectedSubjects = Object.keys(payload.commonSubjectSelections).filter(
    (subject) =>
      toText(subject) && payload.commonSubjectSelections[subject] === true
  );

  if (selectedSubjects.length === 0) {
    fieldErrors.commonSubjectSelections =
      "공통/일반선택과목은 최소 1개 이상 선택해야 합니다.";
    return fieldErrors;
  }

  if (payload.subjectCalculationMode === "integrated") {
    Object.assign(fieldErrors, collectIntegratedSelectionFieldErrors(payload));

    if (payload.switches.applyCommonWeight) {
      if (payload.commonWeightMode === "by_rank") {
        for (let index = 0; index < selectedSubjects.length; index += 1) {
          const weight = payload.commonRankWeights[String(index + 1)];

          if (parseNumber(weight) == null) {
            fieldErrors[`commonRankWeights.${index + 1}`] =
              `${index + 1}순위 가중치(%)를 입력해 주세요.`;
          }
        }
      } else {
        for (const subject of selectedSubjects) {
          const weight = payload.commonWeights[subject];

          if (parseNumber(weight) == null) {
            fieldErrors[`commonWeights.${subject}`] =
              `${subject}의 가중치(%)를 입력해 주세요.`;
          }
        }
      }
    }

    return fieldErrors;
  }

  const topCount = parseIntOrDefault(payload.commonTopReflectionCount, 0);
  const maxPerSubjectCount = parseIntOrDefault(
    payload.commonMaxPerSubjectReflectionCount,
    0
  );

  const normalizedCommonSelectionMode: CommonSelectionMode =
    payload.commonSelectionMode === "top_n_across_selected_subjects" ||
    maxPerSubjectCount > 0
      ? "top_n_across_selected_subjects"
      : "per_subject_count";

  if (normalizedCommonSelectionMode === "top_n_across_selected_subjects") {
    if (topCount <= 0) {
      fieldErrors.commonTopReflectionCount =
        "공통/일반선택 상위 반영 과목 수를 1 이상 입력해 주세요.";
    }

    if (
      topCount > 0 &&
      maxPerSubjectCount > 0 &&
      selectedSubjects.length > 0 &&
      maxPerSubjectCount * selectedSubjects.length < topCount
    ) {
      fieldErrors.commonMaxPerSubjectReflectionCount =
        "한 교과당 최대 과목수 설정으로는 공통/일반선택 상위 반영 과목 수를 채울 수 없습니다. 선택 교과 수를 늘리거나 한 교과당 최대 과목수를 높여 주세요.";
    }

    if (payload.switches.applyCommonWeight) {
      if (payload.commonWeightMode === "by_rank") {
        for (let index = 0; index < selectedSubjects.length; index += 1) {
          const weight = payload.commonRankWeights[String(index + 1)];

          if (parseNumber(weight) == null) {
            fieldErrors[`commonRankWeights.${index + 1}`] =
              `${index + 1}순위 가중치(%)를 입력해 주세요.`;
          }
        }
      } else {
        for (const subject of selectedSubjects) {
          const weight = payload.commonWeights[subject];

          if (parseNumber(weight) == null) {
            fieldErrors[`commonWeights.${subject}`] =
              `${subject}의 가중치(%)를 입력해 주세요.`;
          }
        }
      }
    }

    return fieldErrors;
  }

  for (const subject of selectedSubjects) {
    const useAllSubjects = payload.commonUseAllSubjects[subject] === true;
    const reflectionCount = payload.commonReflectionCounts[subject];
    const weight = payload.commonWeights[subject];

    if (!useAllSubjects && parseIntOrDefault(reflectionCount, 0) <= 0) {
      fieldErrors[`commonReflectionCounts.${subject}`] =
        `${subject}의 반영 과목 수를 입력해 주세요.`;
    }

    if (
      payload.switches.applyCommonWeight &&
      payload.commonWeightMode === "by_subject" &&
      parseNumber(weight) == null
    ) {
      fieldErrors[`commonWeights.${subject}`] =
        `${subject}의 가중치(%)를 입력해 주세요.`;
    }
  }

  if (payload.switches.applyCommonWeight && payload.commonWeightMode === "by_rank") {
    for (let index = 0; index < selectedSubjects.length; index += 1) {
      const weight = payload.commonRankWeights[String(index + 1)];

      if (parseNumber(weight) == null) {
        fieldErrors[`commonRankWeights.${index + 1}`] =
          `${index + 1}순위 가중치(%)를 입력해 주세요.`;
      }
    }
  }

  return fieldErrors;
}

function validateCareerSubjectFields(payload: SaveUniversityConversionPayload) {
  const fieldErrors: Record<string, string> = {};
  const effectiveIncludeCareerSubjects =
    payload.switches.includeCareerSubjects &&
    hasEnabledCareerInclusionSwitches({
      includeCareerSelectionSubjects:
        payload.switches.includeCareerSelectionSubjects,
      includeSpecializedSubjects: payload.switches.includeSpecializedSubjects,
    });

  if (!effectiveIncludeCareerSubjects) {
    return fieldErrors;
  }

  const selectedCareerSubjects = CAREER_SUBJECT_KEYS.filter(
    (subject) => payload.careerSubjectSelections[subject] === true
  );

  if (selectedCareerSubjects.length === 0) {
    fieldErrors.careerSubjectSelections =
      "진로선택/전문교과는 최소 1개 이상 선택해야 합니다.";
    return fieldErrors;
  }

  if (payload.subjectCalculationMode === "integrated") {
    Object.assign(fieldErrors, collectIntegratedSelectionFieldErrors(payload));

    return fieldErrors;
  }

  if (payload.careerSelectionMode === "top_n_across_selected_subjects") {
    if (parseIntOrDefault(payload.careerTopReflectionCount, 0) <= 0) {
      fieldErrors.careerTopReflectionCount =
        "진로선택/전문교과 상위 반영 과목 수를 1 이상 입력해 주세요.";
    }

    return fieldErrors;
  }

  for (const subject of selectedCareerSubjects) {
    const useAllSubjects = payload.careerUseAllSubjects[subject] === true;
    const reflectionCount = payload.careerReflectionCounts[subject];

    if (!useAllSubjects && parseIntOrDefault(reflectionCount, 0) <= 0) {
      fieldErrors[`careerReflectionCounts.${subject}`] =
        `${subject}의 반영 과목 수를 입력해 주세요.`;
    }
  }

  return fieldErrors;
}

function validatePayload(payload: SaveUniversityConversionPayload) {
  const fieldErrors: Record<string, string> = {};
  const effectiveIncludeCommonSubjects = hasEnabledCommonInclusionSwitches({
    includeCommonSubjects: payload.switches.includeCommonSubjects,
    includeRegularElectiveSubjects:
      payload.switches.includeRegularElectiveSubjects,
  });
  const effectiveIncludeCareerSubjects =
    payload.switches.includeCareerSubjects &&
    hasEnabledCareerInclusionSwitches({
      includeCareerSelectionSubjects:
        payload.switches.includeCareerSelectionSubjects,
      includeSpecializedSubjects: payload.switches.includeSpecializedSubjects,
    });

  if (payload.mode === "edit" && !toText(payload.ruleId)) {
    fieldErrors.ruleId = "수정 모드에서는 ruleId가 필요합니다.";
  }

  if (payload.action === "review" || payload.action === "activate") {
    if (!toText(payload.targetValues.region)) {
      fieldErrors["targetValues.region"] = "지역은 필수입니다.";
    }
    if (!toText(payload.targetValues.university)) {
      fieldErrors["targetValues.university"] = "대학은 필수입니다.";
    }
    if (!toText(payload.targetValues.admissionType)) {
      fieldErrors["targetValues.admissionType"] = "전형유형은 필수입니다.";
    }

    Object.assign(fieldErrors, collectIntegratedSelectionFieldErrors(payload));
    Object.assign(fieldErrors, validateCommonSubjectFields(payload));
    Object.assign(fieldErrors, validateCareerSubjectFields(payload));
  }

  if (payload.switches.includeAttendance && payload.attendanceRows.length === 0) {
    fieldErrors.attendanceRows = "출결 반영 사용 시 출결 기준표가 필요합니다.";
  }

  if (
    effectiveIncludeCareerSubjects &&
    !toText(payload.careerAchievementFormulaName)
  ) {
    fieldErrors.careerAchievementFormulaName =
      "진로선택/전문교과 반영 사용 시 성취도 환산식 이름이 필요합니다.";
  }

  if (
    payload.applyCustomCommonFormula &&
    effectiveIncludeCommonSubjects &&
    !toText(payload.commonCustomFormulaBody)
  ) {
    fieldErrors.commonCustomFormulaBody =
      "공통/일반선택과목 계산식 직접 입력 적용 시 계산식 상세를 입력해 주세요.";
  }

  if (!isValidFinalFormulaSyntax(payload.formulaBody)) {
    fieldErrors.formulaBody =
      "환산 계산식 형식이 올바르지 않습니다. 통합 교과 반영점수, 공통/일반선택 반영점수, 공통교과 반영점수, 공통과목 반영점수, 진로선택/전문교과 반영점수, 진로/전문교과 반영점수, 진로선택 반영점수, 전문교과 반영점수, 출결 반영점수, 이수학점 합(= 반영 교과의 이수단위 합)을 일반 표기 또는 {토큰} 표기로 사용할 수 있습니다.";
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

function normalizeLegacyCareerPayloadFromRaw(
  rawRecord: Record<string, unknown> | null
) {
  const nextSelections = createDefaultCareerSubjectSelections();
  const nextUseAll = createDefaultCareerUseAllSubjects();
  const nextCounts = createDefaultCareerReflectionCounts();

  if (!rawRecord) {
    return {
      careerSubjectSelections: nextSelections,
      careerUseAllSubjects: nextUseAll,
      careerReflectionCounts: nextCounts,
    };
  }

  const legacySelections = isBooleanRecord(rawRecord.careerSubjectSelections)
    ? rawRecord.careerSubjectSelections
    : null;

  const legacyUseAll = isBooleanRecord(rawRecord.careerUseAllSubjects)
    ? rawRecord.careerUseAllSubjects
    : null;

  const legacyCounts = isStringRecord(rawRecord.careerReflectionCounts)
    ? rawRecord.careerReflectionCounts
    : null;

  for (const key of CAREER_SUBJECT_KEYS) {
    if (legacySelections && typeof legacySelections[key] === "boolean") {
      nextSelections[key] = legacySelections[key];
    }
    if (legacyUseAll && typeof legacyUseAll[key] === "boolean") {
      nextUseAll[key] = legacyUseAll[key];
    }
    if (legacyCounts && typeof legacyCounts[key] === "string") {
      nextCounts[key] = legacyCounts[key];
    }
  }

  if (legacySelections && typeof legacySelections["전문교과"] === "boolean") {
    nextSelections["기타과목"] =
      nextSelections["기타과목"] || legacySelections["전문교과"];
  }

  if (legacyUseAll && typeof legacyUseAll["전문교과"] === "boolean") {
    nextUseAll["기타과목"] =
      nextUseAll["기타과목"] || legacyUseAll["전문교과"];
  }

  if (legacyCounts && typeof legacyCounts["전문교과"] === "string") {
    if (!toText(nextCounts["기타과목"])) {
      nextCounts["기타과목"] = legacyCounts["전문교과"];
    }
  }

  const totalSelected =
    legacySelections && typeof legacySelections["전체"] === "boolean"
      ? legacySelections["전체"]
      : false;

  const totalUseAll =
    legacyUseAll && typeof legacyUseAll["전체"] === "boolean"
      ? legacyUseAll["전체"]
      : false;

  const totalCount =
    legacyCounts && typeof legacyCounts["전체"] === "string"
      ? legacyCounts["전체"]
      : "1";

  if (totalSelected) {
    const hasSpecificSelection = CAREER_SUBJECT_KEYS.some(
      (key) => nextSelections[key]
    );

    if (!hasSpecificSelection) {
      for (const key of CAREER_SUBJECT_KEYS) {
        nextSelections[key] = true;
        nextUseAll[key] = totalUseAll;
        nextCounts[key] = totalUseAll ? "" : totalCount;
      }
    }
  }

  return {
    careerSubjectSelections: nextSelections,
    careerUseAllSubjects: nextUseAll,
    careerReflectionCounts: nextCounts,
  };
}

function readOptionalIncludeCommonSubjectsFromRawPayload(
  rawPayload: Prisma.JsonValue | null | undefined
) {
  const rawRecord = isRecord(rawPayload) ? rawPayload : null;
  const rawSwitches = isRecord(rawRecord?.switches) ? rawRecord.switches : null;

  return isBoolean(rawSwitches?.includeCommonSubjects)
    ? rawSwitches.includeCommonSubjects
    : null;
}

function readOptionalIncludeRegularElectiveSubjectsFromRawPayload(
  rawPayload: Prisma.JsonValue | null | undefined
) {
  const rawRecord = isRecord(rawPayload) ? rawPayload : null;
  const rawSwitches = isRecord(rawRecord?.switches) ? rawRecord.switches : null;

  if (isBoolean(rawSwitches?.includeRegularElectiveSubjects)) {
    return rawSwitches.includeRegularElectiveSubjects;
  }

  return isBoolean(rawSwitches?.includeGeneralSelectionSubjects)
    ? rawSwitches.includeGeneralSelectionSubjects
    : null;
}

function readOptionalIncludeCommonSubjectsFromRuleRecord(
  rule: unknown
): boolean | null {
  if (!isRecord(rule)) {
    return null;
  }

  const value = rule["includeCommonSubjects"];
  return isBoolean(value) ? value : null;
}

function readExtendedOptionsFromRawPayload(
  rawPayload: Prisma.JsonValue | null | undefined
) {
  const rawRecord = isRecord(rawPayload) ? rawPayload : null;
  const rawSwitches = isRecord(rawRecord?.switches) ? rawRecord.switches : null;
  const legacyCareer = normalizeLegacyCareerPayloadFromRaw(rawRecord);

  return {
    subjectCalculationMode: isSubjectCalculationMode(
      rawRecord?.subjectCalculationMode
    )
      ? rawRecord.subjectCalculationMode
      : isBoolean(rawRecord?.useMixedSelectionMode) &&
        rawRecord.useMixedSelectionMode
      ? "integrated"
      : DEFAULT_SUBJECT_CALCULATION_MODE,

    integratedSelectionMode: isIntegratedSelectionMode(
      rawRecord?.integratedSelectionMode
    )
      ? rawRecord.integratedSelectionMode
      : DEFAULT_INTEGRATED_SELECTION_MODE,

    integratedTotalReflectionCount:
      typeof rawRecord?.integratedTotalReflectionCount === "string"
        ? rawRecord.integratedTotalReflectionCount
        : typeof rawRecord?.mixedTotalReflectionCount === "string"
        ? rawRecord.mixedTotalReflectionCount
        : DEFAULT_INTEGRATED_TOTAL_REFLECTION_COUNT,

    integratedMaxCareerReflectionCount:
      typeof rawRecord?.integratedMaxCareerReflectionCount === "string"
        ? rawRecord.integratedMaxCareerReflectionCount
        : typeof rawRecord?.integratedCareerMaxReflectionCount === "string"
        ? rawRecord.integratedCareerMaxReflectionCount
        : typeof rawRecord?.mixedMaxCareerSpecializedCount === "string"
        ? rawRecord.mixedMaxCareerSpecializedCount
        : typeof rawRecord?.mixedCareerMaxReflectionCount === "string"
        ? rawRecord.mixedCareerMaxReflectionCount
        : DEFAULT_INTEGRATED_MAX_CAREER_REFLECTION_COUNT,

    integratedMaxPerSubjectReflectionCount:
      typeof rawRecord?.integratedMaxPerSubjectReflectionCount === "string"
        ? rawRecord.integratedMaxPerSubjectReflectionCount
        : DEFAULT_INTEGRATED_MAX_PER_SUBJECT_REFLECTION_COUNT,

    integratedKoreanEnglishMathReflectionCount:
      typeof rawRecord?.integratedKoreanEnglishMathReflectionCount === "string"
        ? rawRecord.integratedKoreanEnglishMathReflectionCount
        : DEFAULT_INTEGRATED_KOREAN_ENGLISH_MATH_REFLECTION_COUNT,

    integratedKoreanMathReflectionCount:
      typeof rawRecord?.integratedKoreanMathReflectionCount === "string"
        ? rawRecord.integratedKoreanMathReflectionCount
        : DEFAULT_INTEGRATED_KOREAN_MATH_REFLECTION_COUNT,

    commonWeightMode: isCommonWeightMode(rawRecord?.commonWeightMode)
      ? rawRecord.commonWeightMode
      : DEFAULT_COMMON_WEIGHT_MODE,

    commonRankWeights: normalizeCommonRankWeights(rawRecord?.commonRankWeights),

    commonSelectionMode: isCommonSelectionMode(rawRecord?.commonSelectionMode)
      ? rawRecord.commonSelectionMode
      : parseIntOrDefault(toStringValue(rawRecord?.commonMaxPerSubjectReflectionCount), 0) > 0
      ? "top_n_across_selected_subjects"
      : DEFAULT_COMMON_SELECTION_MODE,

    commonTopReflectionCount:
      typeof rawRecord?.commonTopReflectionCount === "string"
        ? rawRecord.commonTopReflectionCount
        : DEFAULT_COMMON_TOP_REFLECTION_COUNT,

    commonMaxPerSubjectReflectionCount:
      typeof rawRecord?.commonMaxPerSubjectReflectionCount === "string"
        ? rawRecord.commonMaxPerSubjectReflectionCount
        : DEFAULT_COMMON_MAX_PER_SUBJECT_REFLECTION_COUNT,

    applyCustomCommonFormula: isBoolean(rawRecord?.applyCustomCommonFormula)
      ? rawRecord.applyCustomCommonFormula
      : false,

    commonCustomFormulaBody:
      typeof rawRecord?.commonCustomFormulaBody === "string"
        ? rawRecord.commonCustomFormulaBody
        : "",

    socialScienceSelectionMode: isSocialScienceSelectionMode(
      rawRecord?.socialScienceSelectionMode
    )
      ? rawRecord.socialScienceSelectionMode
      : "combined_subjects",

    careerSocialScienceSelectionMode: isCareerSocialScienceSelectionMode(
      rawRecord?.careerSocialScienceSelectionMode
    )
      ? rawRecord.careerSocialScienceSelectionMode
      : DEFAULT_CAREER_SOCIAL_SCIENCE_SELECTION_MODE,

    includeSecondForeignLanguageInEnglish: isBoolean(
      rawRecord?.includeSecondForeignLanguageInEnglish
    )
      ? rawRecord.includeSecondForeignLanguageInEnglish
      : false,

    includeKoreanHistoryInSocial: isBoolean(rawRecord?.includeKoreanHistoryInSocial)
      ? rawRecord.includeKoreanHistoryInSocial
      : false,

    includeKoreanHistoryInSocialScience: isBoolean(
      rawRecord?.includeKoreanHistoryInSocialScience
    )
      ? rawRecord.includeKoreanHistoryInSocialScience
      : false,

    includeKoreanHistoryInSocialWhenBestGroup: isBoolean(
      rawRecord?.includeKoreanHistoryInSocialWhenBestGroup
    )
      ? rawRecord.includeKoreanHistoryInSocialWhenBestGroup
      : false,

    includeCommonGeneralSubjects: isBoolean(
      rawSwitches?.includeCommonGeneralSubjects
    )
      ? rawSwitches.includeCommonGeneralSubjects
      : DEFAULT_INCLUDE_COMMON_GENERAL_SUBJECTS,

    includeRegularElectiveSubjects: isBoolean(
      rawSwitches?.includeRegularElectiveSubjects
    )
      ? rawSwitches.includeRegularElectiveSubjects
      : isBoolean(rawSwitches?.includeGeneralSelectionSubjects)
      ? rawSwitches.includeGeneralSelectionSubjects
      : DEFAULT_INCLUDE_REGULAR_ELECTIVE_SUBJECTS,

    includeCareerSelectionSubjects: isBoolean(
      rawSwitches?.includeCareerSelectionSubjects
    )
      ? rawSwitches.includeCareerSelectionSubjects
      : DEFAULT_INCLUDE_CAREER_SELECTION_SUBJECTS,

    includeSpecializedSubjects: isBoolean(
      rawSwitches?.includeSpecializedSubjects
    )
      ? rawSwitches.includeSpecializedSubjects
      : DEFAULT_INCLUDE_SPECIALIZED_SUBJECTS,

    careerAchievementScoreMode:
      (rawRecord?.careerAchievementScoreMode === "ratio_grade"
        ? "ratio_grade"
        : "direct_score") as CareerAchievementScoreMode,

    careerAchievementAutoGradeMode:
      rawRecord?.careerAchievementAutoGradeMode === "fixed_ratio_percentile_auto"
        ? "fixed_ratio_percentile_auto"
        : DEFAULT_CAREER_ACHIEVEMENT_AUTO_GRADE_MODE,

    careerAchievementAutoGradeRatios: normalizeCareerAchievementAutoGradeRatios(
      rawRecord?.careerAchievementAutoGradeRatios
    ),

    achievementRatioScoreRows: Array.isArray(rawRecord?.achievementRatioScoreRows)
      ? rawRecord.achievementRatioScoreRows
          .filter(isJsonObject)
          .map((row) => ({
            grade: toStringValue(row["grade"]),
            ratio: toStringValue(row["ratio"]),
            score: toStringValue(row["score"]),
          }))
      : [],

    careerSubjectSelections: normalizeCareerSubjectSelections(
      rawRecord?.careerSubjectSelections,
      legacyCareer.careerSubjectSelections
    ),

    careerUseAllSubjects: normalizeCareerUseAllSubjects(
      rawRecord?.careerUseAllSubjects,
      legacyCareer.careerUseAllSubjects
    ),

    careerReflectionCounts: normalizeCareerReflectionCounts(
      rawRecord?.careerReflectionCounts,
      legacyCareer.careerReflectionCounts
    ),
    careerSelectionMode: isCareerSelectionMode(rawRecord?.careerSelectionMode)
      ? rawRecord.careerSelectionMode
      : typeof rawRecord?.careerTopReflectionCount === "string" &&
        rawRecord.careerTopReflectionCount.trim().length > 0
      ? "top_n_across_selected_subjects"
      : DEFAULT_CAREER_SELECTION_MODE,
    careerTopReflectionCount:
      typeof rawRecord?.careerTopReflectionCount === "string"
        ? rawRecord.careerTopReflectionCount
        : DEFAULT_CAREER_TOP_REFLECTION_COUNT,

    careerMissingSubjectScoreAsZero: isBoolean(
      rawSwitches?.careerMissingSubjectScoreAsZero
    )
      ? rawSwitches.careerMissingSubjectScoreAsZero
      : DEFAULT_CAREER_MISSING_SUBJECT_SCORE_AS_ZERO,
  };
}

function buildRuleGroupKey(targetValues: TargetValues) {
  return [
    toText(targetValues.region),
    toText(targetValues.university),
    toText(targetValues.admissionType),
    toText(targetValues.admissionName),
    toText(targetValues.track),
    toText(targetValues.collegeName),
    toText(targetValues.recruitmentUnit),
  ].join("||");
}

function mapDbMode(mode: UniversityConversionRuleMode): "create" | "edit" {
  return mode === UniversityConversionRuleMode.EDIT ? "edit" : "create";
}

function mapDbAction(action: UniversityConversionRuleAction): SaveAction {
  return action === UniversityConversionRuleAction.REVIEW
    ? "review"
    : action === UniversityConversionRuleAction.ACTIVATE
    ? "activate"
    : "draft";
}

function mapDbStatus(
  status: UniversityConversionRuleStatus
): "draft" | "review_requested" | "active" | "inactive" {
  if (status === UniversityConversionRuleStatus.REVIEW_REQUESTED) {
    return "review_requested";
  }

  if (status === UniversityConversionRuleStatus.ACTIVE) {
    return "active";
  }

  if (status === UniversityConversionRuleStatus.INACTIVE) {
    return "inactive";
  }

  return "draft";
}

function resolveCalculatedCareerContributionScore(
  calculatedSummary: Record<string, unknown>
) {
  const direct = calculatedSummary.careerContributionScore;
  if (typeof direct === "string") return direct;
  if (typeof direct === "number" && Number.isFinite(direct)) {
    return String(direct);
  }

  const legacy = calculatedSummary.careerScore;
  if (typeof legacy === "string") return legacy;
  if (typeof legacy === "number" && Number.isFinite(legacy)) {
    return String(legacy);
  }

  return "";
}

const linkedTestSetInclude = {
  scoreRows: {
    orderBy: {
      sortOrder: "asc" as const,
    },
  },
  attendance: true,
} satisfies Prisma.ConversionRuleTestSetInclude;

const ruleDetailInclude = {
  commonSubjectRules: {
    orderBy: {
      sortOrder: "asc" as const,
    },
  },
  gradeScoreRules: {
    orderBy: {
      grade: "asc" as const,
    },
  },
  careerReflectionRules: {
    orderBy: {
      sortOrder: "asc" as const,
    },
  },
  careerAchievementScoreRules: {
    orderBy: {
      achievementLevel: "asc" as const,
    },
  },
  attendanceScoreRules: {
    orderBy: {
      sortOrder: "asc" as const,
    },
  },
} satisfies Prisma.UniversityConversionRuleInclude;

const ruleRecalculationInclude = {
  ...ruleDetailInclude,
  linkedTestSet: {
    include: linkedTestSetInclude,
  },
} satisfies Prisma.UniversityConversionRuleInclude;

type UniversityConversionRuleDetailRecord =
  Prisma.UniversityConversionRuleGetPayload<{
    include: typeof ruleDetailInclude;
  }>;

type UniversityConversionRuleRecalculationRecord =
  Prisma.UniversityConversionRuleGetPayload<{
    include: typeof ruleRecalculationInclude;
  }>;

type LinkedTestSetRecord = Prisma.ConversionRuleTestSetGetPayload<{
  include: typeof linkedTestSetInclude;
}>;

function mapRuleListItem(
  rule: {
    id: string;
    ruleGroupKey: string;
    version: number;
    previousRuleId: string | null;
    region: string;
    university: string;
    admissionType: string;
    admissionName: string;
    track: string;
    collegeName: string;
    recruitmentUnit: string;
    mode: UniversityConversionRuleMode;
    action: UniversityConversionRuleAction;
    status: UniversityConversionRuleStatus;
    isActive: boolean;
    linkedTestSetId: string | null;
    linkedTestSetName: string | null;
    linkedTestRowCount: number;
    attendanceIncluded: boolean;
    calculatedFinalScore: number | null;
    createdAt: Date;
    updatedAt: Date;
    activatedAt: Date | null;
  }
): ApiListItem {
  return {
    ruleId: rule.id,
    ruleGroupKey: rule.ruleGroupKey,
    version: rule.version,
    previousRuleId: rule.previousRuleId,
    region: rule.region,
    university: rule.university,
    admissionType: rule.admissionType,
    admissionName: rule.admissionName,
    track: rule.track,
    collegeName: rule.collegeName,
    recruitmentUnit: rule.recruitmentUnit,
    mode: mapDbMode(rule.mode),
    action: mapDbAction(rule.action),
    status: mapDbStatus(rule.status),
    isActive: rule.isActive,
    linkedTestSetId: rule.linkedTestSetId,
    linkedTestSetName: rule.linkedTestSetName,
    linkedTestRowCount: rule.linkedTestRowCount,
    attendanceIncluded: rule.attendanceIncluded,
    calculatedFinalScore: rule.calculatedFinalScore,
    createdAt: rule.createdAt.toISOString(),
    updatedAt: rule.updatedAt.toISOString(),
    activatedAt: rule.activatedAt ? rule.activatedAt.toISOString() : null,
  };
}

function mapRuleDetail(
  rule: UniversityConversionRuleDetailRecord,
  resolvedScoreTablePayload?: {
    scoreTableBinding: ScoreTableBindingPayload;
    scoreTableRows: ScoreTableRowPayload[];
  }
): ApiRuleDetail {
  const commonSubjectSelections: Record<string, boolean> = {};
  const commonUseAllSubjects: Record<string, boolean> = {};
  const commonReflectionCounts: Record<string, string> = {};
  const commonWeights: Record<string, string> = {};
  const gradeScoreMap: Record<string, string> = {};
  const careerAchievementScores: Record<string, string> = {};

  const dbCareerSelections = createDefaultCareerSubjectSelections();
  const dbCareerUseAll = createDefaultCareerUseAllSubjects();
  const dbCareerCounts = createDefaultCareerReflectionCounts();

  for (const row of rule.commonSubjectRules) {
    commonSubjectSelections[row.subjectLabel] = true;
    commonUseAllSubjects[row.subjectLabel] = row.useAllSubjects === true;
    commonReflectionCounts[row.subjectLabel] =
      row.useAllSubjects === true ? "" : String(row.reflectionCount);
    commonWeights[row.subjectLabel] = String(row.weightPercent);
  }

  for (const row of rule.gradeScoreRules) {
    gradeScoreMap[String(row.grade)] = String(row.score);
  }

  for (const row of rule.careerReflectionRules) {
    if ((CAREER_SUBJECT_KEYS as readonly string[]).includes(row.subjectLabel)) {
      const key = row.subjectLabel as CareerSubjectKey;
      dbCareerSelections[key] = true;
      dbCareerCounts[key] = String(row.reflectionCount);
      dbCareerUseAll[key] = row.reflectionCount === 0;
    }
  }

  for (const row of rule.careerAchievementScoreRules) {
    careerAchievementScores[row.achievementLevel] = String(row.score);
  }

  const attendanceRows: AttendanceRow[] = rule.attendanceScoreRules.map((row) => ({
    id: row.id,
    labelType:
      row.labelType === UniversityConversionAttendanceLabelType.FIXED
        ? "fixed"
        : row.labelType === UniversityConversionAttendanceLabelType.RANGE
        ? "range"
        : "above",
    label: row.label ?? undefined,
    upper: row.upper != null ? String(row.upper) : undefined,
    lower: row.lower != null ? String(row.lower) : undefined,
    score: String(row.score),
  }));

  const extendedOptions = readExtendedOptionsFromRawPayload(rule.rawPayload);
  const rawIncludeCommonSubjects =
    readOptionalIncludeCommonSubjectsFromRawPayload(rule.rawPayload);
  const rawIncludeRegularElectiveSubjects =
    readOptionalIncludeRegularElectiveSubjectsFromRawPayload(rule.rawPayload);
  const legacyIncludeCommonSubjects =
    readOptionalIncludeCommonSubjectsFromRuleRecord(rule);

  const effectiveIncludeCareerSubjects =
    rule.includeCareerSubjects &&
    hasEnabledCareerInclusionSwitches({
      includeCareerSelectionSubjects:
        extendedOptions.includeCareerSelectionSubjects,
      includeSpecializedSubjects: extendedOptions.includeSpecializedSubjects,
    });
  const scoreTablePayloadFromRelation =
    resolvedScoreTablePayload ?? {
      scoreTableBinding: { ...DEFAULT_SCORE_TABLE_BINDING },
      scoreTableRows: [],
    };
  const rawScoreTableBinding = isJsonObject(rule.rawPayload)
    ? normalizeScoreTableBinding(rule.rawPayload.scoreTableBinding)
    : { ...DEFAULT_SCORE_TABLE_BINDING };
  const rawScoreTableRows = isJsonObject(rule.rawPayload)
    ? normalizeScoreTableRows(rule.rawPayload.scoreTableRows)
    : [];

  return {
    ruleId: rule.id,
    ruleGroupKey: rule.ruleGroupKey,
    version: rule.version,
    previousRuleId: rule.previousRuleId,
    mode: mapDbMode(rule.mode),
    action: mapDbAction(rule.action),
    status: mapDbStatus(rule.status),
    isActive: rule.isActive,

    targetValues: {
      region: rule.region,
      university: rule.university,
      admissionType: rule.admissionType,
      admissionName: rule.admissionName,
      track: rule.track,
      collegeName: rule.collegeName,
      recruitmentUnit: rule.recruitmentUnit,
    },

    subjectCalculationMode: extendedOptions.subjectCalculationMode,
    integratedSelectionMode: extendedOptions.integratedSelectionMode,
    integratedTotalReflectionCount:
      extendedOptions.integratedTotalReflectionCount,
    integratedMaxCareerReflectionCount:
      extendedOptions.integratedMaxCareerReflectionCount,
    integratedMaxPerSubjectReflectionCount:
      extendedOptions.integratedMaxPerSubjectReflectionCount,
    integratedKoreanEnglishMathReflectionCount:
      extendedOptions.integratedKoreanEnglishMathReflectionCount,
    integratedKoreanMathReflectionCount:
      extendedOptions.integratedKoreanMathReflectionCount,

    commonSubjectSelections,
    commonUseAllSubjects,
    commonReflectionCounts,
    commonWeights,
    commonWeightMode: extendedOptions.commonWeightMode,
    commonRankWeights: extendedOptions.commonRankWeights,
    commonSelectionMode: extendedOptions.commonSelectionMode,
    commonTopReflectionCount: extendedOptions.commonTopReflectionCount,
    commonMaxPerSubjectReflectionCount:
      extendedOptions.commonMaxPerSubjectReflectionCount,

    gradeScoreMap,

    careerSubjectSelections: normalizeCareerSubjectSelections(
      extendedOptions.careerSubjectSelections,
      dbCareerSelections
    ),
    careerUseAllSubjects: normalizeCareerUseAllSubjects(
      extendedOptions.careerUseAllSubjects,
      dbCareerUseAll
    ),
    careerReflectionCounts: normalizeCareerReflectionCounts(
      extendedOptions.careerReflectionCounts,
      dbCareerCounts
    ),
    careerSelectionMode: extendedOptions.careerSelectionMode,
    careerTopReflectionCount: extendedOptions.careerTopReflectionCount,
    careerAchievementScores,
    careerAchievementFormulaName: rule.careerAchievementFormulaName ?? "",
    careerAchievementFormulaBody: rule.careerAchievementFormulaBody ?? "",
    careerAchievementScoreMode: extendedOptions.careerAchievementScoreMode,
    careerAchievementAutoGradeMode:
      extendedOptions.careerAchievementAutoGradeMode,
    careerAchievementAutoGradeRatios:
      extendedOptions.careerAchievementAutoGradeRatios,
    achievementRatioScoreRows: extendedOptions.achievementRatioScoreRows,

    attendanceRows,

    formulaName: rule.formulaName ?? "",
    formulaBody: rule.formulaBody ?? "",
    formulaMemo: rule.formulaMemo ?? "",

    scoreTableBinding: hasScoreTablePayload(scoreTablePayloadFromRelation)
      ? scoreTablePayloadFromRelation.scoreTableBinding
      : rawScoreTableBinding,
    scoreTableRows:
      scoreTablePayloadFromRelation.scoreTableRows.length > 0
        ? scoreTablePayloadFromRelation.scoreTableRows
        : rawScoreTableRows,

    applyCustomCommonFormula: extendedOptions.applyCustomCommonFormula,
    commonCustomFormulaBody: extendedOptions.commonCustomFormulaBody,

    socialScienceSelectionMode: extendedOptions.socialScienceSelectionMode,
    careerSocialScienceSelectionMode:
      extendedOptions.careerSocialScienceSelectionMode,
    includeSecondForeignLanguageInEnglish:
      extendedOptions.includeSecondForeignLanguageInEnglish,
    includeKoreanHistoryInSocial: extendedOptions.includeKoreanHistoryInSocial,
    includeKoreanHistoryInSocialScience:
      extendedOptions.includeKoreanHistoryInSocialScience,
    includeKoreanHistoryInSocialWhenBestGroup:
      extendedOptions.includeKoreanHistoryInSocialWhenBestGroup,

    switches: {
      applyUnitWeight: rule.applyUnitWeight,
      applyCommonWeight: rule.applyCommonWeight,
      applyConvertedScore: rule.applyConvertedScore,
      includeCommonGeneralSubjects:
        extendedOptions.includeCommonGeneralSubjects,
      includeCommonSubjects:
        rawIncludeCommonSubjects ??
        legacyIncludeCommonSubjects ??
        DEFAULT_INCLUDE_COMMON_SUBJECTS,
      includeRegularElectiveSubjects:
        rawIncludeRegularElectiveSubjects ??
        DEFAULT_INCLUDE_REGULAR_ELECTIVE_SUBJECTS,
      includeCareerSubjects: effectiveIncludeCareerSubjects,
      includeCareerSelectionSubjects:
        extendedOptions.includeCareerSelectionSubjects,
      includeSpecializedSubjects: extendedOptions.includeSpecializedSubjects,
      applyCareerBonus: rule.applyCareerBonus,
      includeAttendance: rule.includeAttendance,
      careerMissingSubjectScoreAsZero:
        extendedOptions.careerMissingSubjectScoreAsZero,
    },

    testScoreLink: {
      testSetId: rule.linkedTestSetId,
      testSetName: rule.linkedTestSetName ?? "",
      rowCount: rule.linkedTestRowCount,
      attendanceIncluded: rule.attendanceIncluded,
    },

    calculatedSummary: {
      commonScore: String(rule.calculatedCommonScore ?? 0),
      careerContributionScore: String(
        rule.calculatedCareerContributionScore ?? 0
      ),
      attendanceScore: String(rule.calculatedAttendanceScore ?? 0),
      finalScore: String(rule.calculatedFinalScore ?? 0),
    },

    createdAt: rule.createdAt.toISOString(),
    updatedAt: rule.updatedAt.toISOString(),
    draftSavedAt: rule.draftSavedAt ? rule.draftSavedAt.toISOString() : null,
    reviewRequestedAt: rule.reviewRequestedAt
      ? rule.reviewRequestedAt.toISOString()
      : null,
    activatedAt: rule.activatedAt ? rule.activatedAt.toISOString() : null,
  };
}

function normalizeIncomingPayload(
  raw: unknown
): SaveUniversityConversionPayload | null {
  if (!isRecord(raw)) {
    return null;
  }

  const targetValues = isRecord(raw.targetValues) ? raw.targetValues : {};
  const switches = isRecord(raw.switches) ? raw.switches : {};
  const testScoreLink = isRecord(raw.testScoreLink) ? raw.testScoreLink : {};
  const hasExplicitScoreTablePayload =
    isBoolean(raw.scoreTablePayloadProvided)
      ? raw.scoreTablePayloadProvided
      : Object.prototype.hasOwnProperty.call(raw, "scoreTableBinding") ||
        Object.prototype.hasOwnProperty.call(raw, "scoreTableRows");
  const calculatedSummary = isRecord(raw.calculatedSummary)
    ? raw.calculatedSummary
    : {};

  const includeCareerSelectionSubjects = isBoolean(
    switches.includeCareerSelectionSubjects
  )
    ? switches.includeCareerSelectionSubjects
    : DEFAULT_INCLUDE_CAREER_SELECTION_SUBJECTS;

  const includeSpecializedSubjects = isBoolean(switches.includeSpecializedSubjects)
    ? switches.includeSpecializedSubjects
    : DEFAULT_INCLUDE_SPECIALIZED_SUBJECTS;

  const includeCareerSubjects = isBoolean(switches.includeCareerSubjects)
    ? switches.includeCareerSubjects
    : includeCareerSelectionSubjects || includeSpecializedSubjects;

  return {
    mode: raw.mode === "edit" ? "edit" : "create",
    action:
      raw.action === "review" || raw.action === "activate"
        ? raw.action
        : "draft",
    ruleId: typeof raw.ruleId === "string" ? raw.ruleId : null,

    targetValues: {
      region: toText(targetValues.region),
      university: toText(targetValues.university),
      admissionType: toText(targetValues.admissionType),
      admissionName: toText(targetValues.admissionName),
      track: toText(targetValues.track),
      collegeName: toText(targetValues.collegeName),
      recruitmentUnit: toText(targetValues.recruitmentUnit),
    },

    subjectCalculationMode: isSubjectCalculationMode(raw.subjectCalculationMode)
      ? raw.subjectCalculationMode
      : DEFAULT_SUBJECT_CALCULATION_MODE,

    integratedSelectionMode: isIntegratedSelectionMode(
      raw.integratedSelectionMode
    )
      ? raw.integratedSelectionMode
      : DEFAULT_INTEGRATED_SELECTION_MODE,

    integratedTotalReflectionCount:
      toStringValue(raw.integratedTotalReflectionCount) ||
      DEFAULT_INTEGRATED_TOTAL_REFLECTION_COUNT,

    integratedMaxCareerReflectionCount:
      toStringValue(raw.integratedMaxCareerReflectionCount) ||
      toStringValue(raw.integratedCareerMaxReflectionCount) ||
      DEFAULT_INTEGRATED_MAX_CAREER_REFLECTION_COUNT,

    integratedMaxPerSubjectReflectionCount:
      toStringValue(raw.integratedMaxPerSubjectReflectionCount) ||
      DEFAULT_INTEGRATED_MAX_PER_SUBJECT_REFLECTION_COUNT,

    integratedKoreanEnglishMathReflectionCount:
      toStringValue(raw.integratedKoreanEnglishMathReflectionCount) ||
      DEFAULT_INTEGRATED_KOREAN_ENGLISH_MATH_REFLECTION_COUNT,

    integratedKoreanMathReflectionCount:
      toStringValue(raw.integratedKoreanMathReflectionCount) ||
      DEFAULT_INTEGRATED_KOREAN_MATH_REFLECTION_COUNT,

    commonSubjectSelections: normalizeBooleanMap(raw.commonSubjectSelections),
    commonUseAllSubjects: normalizeBooleanMap(raw.commonUseAllSubjects),
    commonReflectionCounts: normalizeStringMap(raw.commonReflectionCounts),
    commonWeights: normalizeStringMap(raw.commonWeights),
    commonWeightMode: isCommonWeightMode(raw.commonWeightMode)
      ? raw.commonWeightMode
      : DEFAULT_COMMON_WEIGHT_MODE,
    commonRankWeights: normalizeCommonRankWeights(raw.commonRankWeights),
    commonSelectionMode: isCommonSelectionMode(raw.commonSelectionMode)
      ? raw.commonSelectionMode
      : parseIntOrDefault(toStringValue(raw.commonMaxPerSubjectReflectionCount), 0) > 0
      ? "top_n_across_selected_subjects"
      : DEFAULT_COMMON_SELECTION_MODE,
    commonTopReflectionCount:
      typeof raw.commonTopReflectionCount === "string"
        ? raw.commonTopReflectionCount
        : DEFAULT_COMMON_TOP_REFLECTION_COUNT,
    commonMaxPerSubjectReflectionCount:
      typeof raw.commonMaxPerSubjectReflectionCount === "string"
        ? raw.commonMaxPerSubjectReflectionCount
        : DEFAULT_COMMON_MAX_PER_SUBJECT_REFLECTION_COUNT,

    gradeScoreMap: normalizeStringMap(raw.gradeScoreMap),

    careerSubjectSelections: normalizeCareerSubjectSelections(
      raw.careerSubjectSelections
    ),
    careerUseAllSubjects: normalizeCareerUseAllSubjects(
      raw.careerUseAllSubjects
    ),
    careerReflectionCounts: normalizeCareerReflectionCounts(
      raw.careerReflectionCounts
    ),
    careerSelectionMode: isCareerSelectionMode(raw.careerSelectionMode)
      ? raw.careerSelectionMode
      : typeof raw.careerTopReflectionCount === "string" &&
        raw.careerTopReflectionCount.trim().length > 0
      ? "top_n_across_selected_subjects"
      : DEFAULT_CAREER_SELECTION_MODE,
    careerTopReflectionCount:
      typeof raw.careerTopReflectionCount === "string"
        ? raw.careerTopReflectionCount
        : DEFAULT_CAREER_TOP_REFLECTION_COUNT,
    careerAchievementScores: normalizeStringMap(raw.careerAchievementScores),

    careerAchievementFormulaName: toStringValue(raw.careerAchievementFormulaName),
    careerAchievementFormulaBody: toStringValue(raw.careerAchievementFormulaBody),
    careerAchievementScoreMode:
      (raw.careerAchievementScoreMode === "ratio_grade"
        ? "ratio_grade"
        : "direct_score") as CareerAchievementScoreMode,
    careerAchievementAutoGradeMode:
      raw.careerAchievementAutoGradeMode === "fixed_ratio_percentile_auto"
        ? "fixed_ratio_percentile_auto"
        : DEFAULT_CAREER_ACHIEVEMENT_AUTO_GRADE_MODE,
    careerAchievementAutoGradeRatios: normalizeCareerAchievementAutoGradeRatios(
      raw.careerAchievementAutoGradeRatios
    ),
    achievementRatioScoreRows: Array.isArray(raw.achievementRatioScoreRows)
      ? raw.achievementRatioScoreRows
          .filter(isJsonObject)
          .map((row) => ({
            grade: toStringValue(row["grade"]),
            ratio: toStringValue(row["ratio"]),
            score: toStringValue(row["score"]),
          }))
      : [],

    attendanceRows: normalizeAttendanceRows(raw.attendanceRows),

    formulaName: toStringValue(raw.formulaName),
    formulaBody: toStringValue(raw.formulaBody),
    formulaMemo: toStringValue(raw.formulaMemo),

    scoreTableBinding: normalizeScoreTableBinding(raw.scoreTableBinding),
    scoreTableRows: normalizeScoreTableRows(raw.scoreTableRows),
    scoreTablePayloadProvided: hasExplicitScoreTablePayload,

    applyCustomCommonFormula: isBoolean(raw.applyCustomCommonFormula)
      ? raw.applyCustomCommonFormula
      : false,

    commonCustomFormulaBody: toStringValue(raw.commonCustomFormulaBody),

    socialScienceSelectionMode: isSocialScienceSelectionMode(
      raw.socialScienceSelectionMode
    )
      ? raw.socialScienceSelectionMode
      : "combined_subjects",

    careerSocialScienceSelectionMode: isCareerSocialScienceSelectionMode(
      raw.careerSocialScienceSelectionMode
    )
      ? raw.careerSocialScienceSelectionMode
      : DEFAULT_CAREER_SOCIAL_SCIENCE_SELECTION_MODE,

    includeSecondForeignLanguageInEnglish: isBoolean(
      raw.includeSecondForeignLanguageInEnglish
    )
      ? raw.includeSecondForeignLanguageInEnglish
      : false,

    includeKoreanHistoryInSocial: isBoolean(raw.includeKoreanHistoryInSocial)
      ? raw.includeKoreanHistoryInSocial
      : false,

    includeKoreanHistoryInSocialScience: isBoolean(
      raw.includeKoreanHistoryInSocialScience
    )
      ? raw.includeKoreanHistoryInSocialScience
      : false,

    includeKoreanHistoryInSocialWhenBestGroup: isBoolean(
      raw.includeKoreanHistoryInSocialWhenBestGroup
    )
      ? raw.includeKoreanHistoryInSocialWhenBestGroup
      : false,

    switches: {
      applyUnitWeight: isBoolean(switches.applyUnitWeight)
        ? switches.applyUnitWeight
        : false,
      applyCommonWeight: isBoolean(switches.applyCommonWeight)
        ? switches.applyCommonWeight
        : false,
      applyConvertedScore: isBoolean(switches.applyConvertedScore)
        ? switches.applyConvertedScore
        : false,
      includeCommonGeneralSubjects: isBoolean(
        switches.includeCommonGeneralSubjects
      )
        ? switches.includeCommonGeneralSubjects
        : DEFAULT_INCLUDE_COMMON_GENERAL_SUBJECTS,
      includeCommonSubjects: isBoolean(switches.includeCommonSubjects)
        ? switches.includeCommonSubjects
        : DEFAULT_INCLUDE_COMMON_SUBJECTS,
      includeRegularElectiveSubjects: isBoolean(
        switches.includeRegularElectiveSubjects
      )
        ? switches.includeRegularElectiveSubjects
        : isBoolean(switches.includeGeneralSelectionSubjects)
        ? switches.includeGeneralSelectionSubjects
        : DEFAULT_INCLUDE_REGULAR_ELECTIVE_SUBJECTS,
      includeCareerSubjects,
      includeCareerSelectionSubjects,
      includeSpecializedSubjects,
      applyCareerBonus: isBoolean(switches.applyCareerBonus)
        ? switches.applyCareerBonus
        : false,
      includeAttendance: isBoolean(switches.includeAttendance)
        ? switches.includeAttendance
        : false,
      careerMissingSubjectScoreAsZero: isBoolean(
        switches.careerMissingSubjectScoreAsZero
      )
        ? switches.careerMissingSubjectScoreAsZero
        : DEFAULT_CAREER_MISSING_SUBJECT_SCORE_AS_ZERO,
    },
    testScoreLink: {
      testSetId:
        typeof testScoreLink.testSetId === "string"
          ? testScoreLink.testSetId
          : null,
      testSetName: toText(testScoreLink.testSetName),
      rowCount: parseIntLike(testScoreLink.rowCount, 0),
      attendanceIncluded: isBoolean(testScoreLink.attendanceIncluded)
        ? testScoreLink.attendanceIncluded
        : false,
    },

    calculatedSummary: {
      commonScore: toStringValue(calculatedSummary.commonScore),
      careerContributionScore:
        resolveCalculatedCareerContributionScore(calculatedSummary),
      attendanceScore: toStringValue(calculatedSummary.attendanceScore),
      finalScore: toStringValue(calculatedSummary.finalScore),
    },
  };
}
function buildPayloadFromRuleDetail(
  detail: ApiRuleDetail
): SaveUniversityConversionPayload {
  return {
    mode: detail.mode,
    action: detail.action,
    ruleId: detail.ruleId,
    targetValues: { ...detail.targetValues },

    subjectCalculationMode: detail.subjectCalculationMode,
    integratedSelectionMode: detail.integratedSelectionMode,
    integratedTotalReflectionCount: detail.integratedTotalReflectionCount,
    integratedMaxCareerReflectionCount:
      detail.integratedMaxCareerReflectionCount,
    integratedMaxPerSubjectReflectionCount:
      detail.integratedMaxPerSubjectReflectionCount,
    integratedKoreanEnglishMathReflectionCount:
      detail.integratedKoreanEnglishMathReflectionCount,
    integratedKoreanMathReflectionCount:
      detail.integratedKoreanMathReflectionCount,

    commonSubjectSelections: { ...detail.commonSubjectSelections },
    commonUseAllSubjects: { ...detail.commonUseAllSubjects },
    commonReflectionCounts: { ...detail.commonReflectionCounts },
    commonWeights: { ...detail.commonWeights },
    commonWeightMode: detail.commonWeightMode,
    commonRankWeights: { ...detail.commonRankWeights },
    commonSelectionMode: detail.commonSelectionMode,
    commonTopReflectionCount: detail.commonTopReflectionCount,
    commonMaxPerSubjectReflectionCount:
      detail.commonMaxPerSubjectReflectionCount,

    gradeScoreMap: { ...detail.gradeScoreMap },

    careerSubjectSelections: { ...detail.careerSubjectSelections },
    careerUseAllSubjects: { ...detail.careerUseAllSubjects },
    careerReflectionCounts: { ...detail.careerReflectionCounts },
    careerSelectionMode: detail.careerSelectionMode,
    careerTopReflectionCount: detail.careerTopReflectionCount,
    careerAchievementScores: { ...detail.careerAchievementScores },
    careerAchievementFormulaName: detail.careerAchievementFormulaName,
    careerAchievementFormulaBody: detail.careerAchievementFormulaBody,
    careerAchievementScoreMode: detail.careerAchievementScoreMode,
    careerAchievementAutoGradeMode: detail.careerAchievementAutoGradeMode,
    careerAchievementAutoGradeRatios: {
      ...detail.careerAchievementAutoGradeRatios,
    },
    achievementRatioScoreRows: detail.achievementRatioScoreRows.map((row) => ({
      ...row,
    })),

    attendanceRows: detail.attendanceRows.map((row) => ({ ...row })),

    formulaName: detail.formulaName,
    formulaBody: detail.formulaBody,
    formulaMemo: detail.formulaMemo,

    scoreTableBinding: { ...detail.scoreTableBinding },
    scoreTableRows: detail.scoreTableRows.map((row) => ({ ...row })),
    scoreTablePayloadProvided: true,

    applyCustomCommonFormula: detail.applyCustomCommonFormula,
    commonCustomFormulaBody: detail.commonCustomFormulaBody,

    socialScienceSelectionMode: detail.socialScienceSelectionMode,
    careerSocialScienceSelectionMode:
      detail.careerSocialScienceSelectionMode,
    includeSecondForeignLanguageInEnglish:
      detail.includeSecondForeignLanguageInEnglish,
    includeKoreanHistoryInSocial: detail.includeKoreanHistoryInSocial,
    includeKoreanHistoryInSocialScience:
      detail.includeKoreanHistoryInSocialScience,
    includeKoreanHistoryInSocialWhenBestGroup:
      detail.includeKoreanHistoryInSocialWhenBestGroup,

    switches: {
      ...detail.switches,
    },

    testScoreLink: {
      ...detail.testScoreLink,
    },

    calculatedSummary: {
      ...detail.calculatedSummary,
    },
  };
}

async function resolveLinkedTestSetRecord(
  tx: Prisma.TransactionClient,
  testSetId: string | null
): Promise<LinkedTestSetRecord | null> {
  const normalizedTestSetId = normalizeOptionalText(testSetId);

  if (!normalizedTestSetId) {
    return null;
  }

  const linkedTestSet = await tx.conversionRuleTestSet.findUnique({
    where: {
      id: normalizedTestSetId,
    },
    include: linkedTestSetInclude,
  });

  if (!linkedTestSet) {
    throw new Error("연결된 성적 데이터 세트를 찾을 수 없습니다.");
  }

  return linkedTestSet;
}

function buildNormalizedPayloadWithCalculatedSummary(
  payload: SaveUniversityConversionPayload,
  calculatedSummaryNumbers: CalculatedSummaryNumbers,
  linkedTestSet: LinkedTestSetRecord | null,
  calculatedAttendance: UniversityConversionCalculationAttendance
): SaveUniversityConversionPayload {
  return {
    ...payload,
    testScoreLink: {
      ...payload.testScoreLink,
      rowCount: linkedTestSet
        ? linkedTestSet.scoreRows.length
        : payload.testScoreLink.rowCount,
      attendanceIncluded: linkedTestSet
        ? hasAttendanceCalculationValues(calculatedAttendance)
        : payload.testScoreLink.attendanceIncluded,
    },
    calculatedSummary: toCalculatedSummaryStrings(calculatedSummaryNumbers),
  };
}

async function resolveCalculatedSummaryForPayload(
  tx: Prisma.TransactionClient,
  payload: SaveUniversityConversionPayload
) {
  const hydratedPayload = await hydratePayloadWithStoredScoreTable(tx, payload);
  const linkedTestSet = await resolveLinkedTestSetRecord(
    tx,
    hydratedPayload.testScoreLink.testSetId
  );

  if (!linkedTestSet) {
    return {
      payload: hydratedPayload,
      linkedTestSet,
      calculatedAttendance: null,
      calculatedSummaryNumbers: readCalculatedSummaryNumbersFromPayload(
        hydratedPayload
      ),
    };
  }

  const calculatedAttendance = await resolveLinkedTestSetAttendanceForCalculation(
    tx,
    linkedTestSet
  );

  const calculatedSummaryNumbers =
    calculateUniversityConversionSummaryFromTestSet({
      payload: hydratedPayload,
      scoreRows: linkedTestSet.scoreRows,
      attendance: calculatedAttendance,
    });

  return {
    payload: hydratedPayload,
    linkedTestSet,
    calculatedAttendance,
    calculatedSummaryNumbers,
  };
}

async function resolveLinkedTestSetRecordByPrisma(testSetId: string | null | undefined) {
  const normalizedTestSetId = normalizeOptionalText(testSetId);

  if (!normalizedTestSetId) {
    return null;
  }

  const linkedTestSet = await prisma.conversionRuleTestSet.findUnique({
    where: {
      id: normalizedTestSetId,
    },
    include: linkedTestSetInclude,
  });

  if (!linkedTestSet) {
    throw new Error("연결된 성적 데이터 세트를 찾을 수 없습니다.");
  }

  return linkedTestSet;
}

async function resolveCalculatedSummaryForPayloadOutsideTransaction(
  payload: SaveUniversityConversionPayload
) {
  const hydratedPayload = await hydratePayloadWithStoredScoreTable(prisma, payload);
  const linkedTestSet = await resolveLinkedTestSetRecordByPrisma(
    hydratedPayload.testScoreLink.testSetId
  );

  if (!linkedTestSet) {
    return {
      payload: hydratedPayload,
      linkedTestSet,
      calculatedAttendance: null,
      calculatedSummaryNumbers: readCalculatedSummaryNumbersFromPayload(
        hydratedPayload
      ),
    };
  }

  const calculatedAttendance = await resolveLinkedTestSetAttendanceForCalculation(
    prisma,
    linkedTestSet
  );

  const calculatedSummaryNumbers =
    calculateUniversityConversionSummaryFromTestSet({
      payload: hydratedPayload,
      scoreRows: linkedTestSet.scoreRows,
      attendance: calculatedAttendance,
    });

  return {
    payload: hydratedPayload,
    linkedTestSet,
    calculatedAttendance,
    calculatedSummaryNumbers,
  };
}

async function ensureActiveRuleCalculatedSummaryUpToDate(
  tx: Prisma.TransactionClient,
  rule: UniversityConversionRuleRecalculationRecord
): Promise<UniversityConversionRuleRecalculationRecord> {
  if (!rule.isActive || !rule.linkedTestSetId || !rule.linkedTestSet) {
    return rule;
  }

  const resolvedScoreTablePayload = await resolveScoreTablePayloadByRuleId(
    tx,
    rule.id
  );
  const detail = mapRuleDetail(rule, resolvedScoreTablePayload);
  const payload = buildPayloadFromRuleDetail(detail);

  const calculatedAttendance = await resolveLinkedTestSetAttendanceForCalculation(
    tx,
    rule.linkedTestSet
  );

  const calculatedSummaryNumbers =
    calculateUniversityConversionSummaryFromTestSet({
      payload,
      scoreRows: rule.linkedTestSet.scoreRows,
      attendance: calculatedAttendance,
    });

  const currentSummaryNumbers = readCalculatedSummaryNumbersFromRuleRecord(rule);
  const nextPayload = buildNormalizedPayloadWithCalculatedSummary(
    payload,
    calculatedSummaryNumbers,
    rule.linkedTestSet,
    calculatedAttendance
  );

  const shouldUpdate =
    !isSameCalculatedSummary(currentSummaryNumbers, calculatedSummaryNumbers) ||
    rule.linkedTestRowCount !== nextPayload.testScoreLink.rowCount ||
    rule.attendanceIncluded !== nextPayload.testScoreLink.attendanceIncluded;

  if (!shouldUpdate) {
    return rule;
  }

  const updatedAt = new Date();

  await tx.universityConversionRule.update({
    where: {
      id: rule.id,
    },
    data: {
      linkedTestRowCount: nextPayload.testScoreLink.rowCount,
      attendanceIncluded: nextPayload.testScoreLink.attendanceIncluded,
      calculatedCommonScore: calculatedSummaryNumbers.commonScore,
      calculatedCareerContributionScore:
        calculatedSummaryNumbers.careerContributionScore,
      calculatedAttendanceScore: calculatedSummaryNumbers.attendanceScore,
      calculatedFinalScore: calculatedSummaryNumbers.finalScore,
      rawPayload: cloneJson(nextPayload),
    },
  });

  return {
    ...rule,
    linkedTestRowCount: nextPayload.testScoreLink.rowCount,
    attendanceIncluded: nextPayload.testScoreLink.attendanceIncluded,
    calculatedCommonScore: calculatedSummaryNumbers.commonScore,
    calculatedCareerContributionScore:
      calculatedSummaryNumbers.careerContributionScore,
    calculatedAttendanceScore: calculatedSummaryNumbers.attendanceScore,
    calculatedFinalScore: calculatedSummaryNumbers.finalScore,
    rawPayload: cloneJson(nextPayload),
    updatedAt,
  };
}

async function syncScoreTablePayloadForRule(
  tx: Prisma.TransactionClient,
  ruleId: string,
  payload: Pick<
    SaveUniversityConversionPayload,
    "subjectCalculationMode" | "scoreTableBinding" | "scoreTableRows"
  >
) {
  const scoreTableBindingDelegate = getPrismaDelegate<any>(
    tx,
    "universityConversionRuleScoreTableBinding"
  );
  const normalizedBinding = normalizeScoreTableBinding(payload.scoreTableBinding);
  const persistedBinding: ScoreTableBindingPayload = {
    ...normalizedBinding,
    sourceMetric:
      payload.subjectCalculationMode === "integrated"
        ? "INTEGRATED_AVERAGE_SCORE"
        : "COMMON_SCORE",
  };
  const normalizedRows = normalizeScoreTableRows(payload.scoreTableRows);
  const scoreTableCode = `university-conversion-rule-${ruleId}`;
  const scoreTableName = `대학별 환산규칙 점수표 ${ruleId}`;
  const rowCreateData = normalizedRows.map((row) => ({
    minScore: row.minScore,
    maxScore: row.maxScore,
    finalGrade: row.finalGrade,
    score1000: row.score1000,
    score700: row.score700,
    score400: row.score400,
    score200: row.score200,
    score150: row.score150,
    sortOrder: row.sortOrder,
  }));

  await scoreTableBindingDelegate.upsert({
    where: { ruleId },
    create: {
      rule: {
        connect: {
          id: ruleId,
        },
      },
      applyMode: persistedBinding.applyMode,
      sourceMetric: persistedBinding.sourceMetric,
      baseColumn: persistedBinding.baseColumn,
      scoreTable: {
        create: {
          code: scoreTableCode,
          name: scoreTableName,
          rows: {
            create: rowCreateData,
          },
        },
      },
    },
    update: {
      applyMode: persistedBinding.applyMode,
      sourceMetric: persistedBinding.sourceMetric,
      baseColumn: persistedBinding.baseColumn,
      scoreTable: {
        upsert: {
          create: {
            code: scoreTableCode,
            name: scoreTableName,
            rows: {
              create: rowCreateData,
            },
          },
          update: {
            rows: {
              deleteMany: {},
              create: rowCreateData,
            },
          },
        },
      },
    },
  });
}

async function refreshActiveRuleCalculatedSummaryById(ruleId: string) {
  return prisma.universityConversionRule.findUnique({
    where: {
      id: ruleId,
    },
    include: ruleDetailInclude,
  });
}

async function refreshActiveRuleCalculatedSummariesForList(ruleIds: string[]) {
  const result = new Map<
    string,
    {
      linkedTestRowCount: number;
      attendanceIncluded: boolean;
      calculatedFinalScore: number | null;
      updatedAt: Date;
    }
  >();

  const normalizedRuleIds = Array.from(
    new Set(
      ruleIds
        .map((ruleId) => normalizeOptionalText(ruleId))
        .filter((ruleId): ruleId is string => Boolean(ruleId))
    )
  );

  if (normalizedRuleIds.length === 0) {
    return result;
  }

  const refreshedRules = await prisma.$transaction(async (tx) => {
    const rules = await tx.universityConversionRule.findMany({
      where: {
        id: {
          in: normalizedRuleIds,
        },
        isActive: true,
      },
      include: ruleRecalculationInclude,
    });

    const nextRules: UniversityConversionRuleRecalculationRecord[] = [];

    for (const rule of rules) {
      nextRules.push(await ensureActiveRuleCalculatedSummaryUpToDate(tx, rule));
    }

    return nextRules;
  }, PRISMA_INTERACTIVE_TX_OPTIONS);

  for (const rule of refreshedRules) {
    result.set(rule.id, {
      linkedTestRowCount: rule.linkedTestRowCount,
      attendanceIncluded: rule.attendanceIncluded,
      calculatedFinalScore: rule.calculatedFinalScore,
      updatedAt: rule.updatedAt,
    });
  }

  return result;
}

async function persistUniversityConversionRule(
  payload: SaveUniversityConversionPayload
): Promise<PersistUniversityConversionRuleResult> {
  const ruleGroupKey = buildRuleGroupKey(payload.targetValues);

  const modeValue =
    payload.mode === "edit"
      ? UniversityConversionRuleMode.EDIT
      : UniversityConversionRuleMode.CREATE;

  const actionValue =
    payload.action === "draft"
      ? UniversityConversionRuleAction.DRAFT
      : payload.action === "review"
      ? UniversityConversionRuleAction.REVIEW
      : UniversityConversionRuleAction.ACTIVATE;

  const statusValue =
    payload.action === "draft"
      ? UniversityConversionRuleStatus.DRAFT
      : payload.action === "review"
      ? UniversityConversionRuleStatus.REVIEW_REQUESTED
      : UniversityConversionRuleStatus.ACTIVE;

  const now = new Date();

  const selectedCommonSubjects = Object.keys(
    payload.commonSubjectSelections ?? {}
  ).filter(
    (subject) =>
      toText(subject) && payload.commonSubjectSelections[subject] === true
  );

  const selectedCareerSubjects = CAREER_SUBJECT_KEYS.filter(
    (subject) => payload.careerSubjectSelections[subject] === true
  );

  const effectiveIncludeCommonSubjects = hasEnabledCommonInclusionSwitches({
    includeCommonSubjects: payload.switches.includeCommonSubjects,
    includeRegularElectiveSubjects:
      payload.switches.includeRegularElectiveSubjects,
  });

  const effectiveIncludeCareerSubjects =
    payload.switches.includeCareerSubjects &&
    hasEnabledCareerInclusionSwitches({
      includeCareerSelectionSubjects:
        payload.switches.includeCareerSelectionSubjects,
      includeSpecializedSubjects: payload.switches.includeSpecializedSubjects,
    });

  const {
    payload: payloadWithScoreTable,
    linkedTestSet,
    calculatedAttendance,
    calculatedSummaryNumbers,
  } = await resolveCalculatedSummaryForPayloadOutsideTransaction(payload);

  const previousTargetValues =
    payload.mode === "edit"
      ? {
          region: "",
          university: "",
          admissionType: "",
          admissionName: "",
          track: "",
          collegeName: "",
          recruitmentUnit: "",
        }
      : null;

  const saved = await prisma.$transaction(async (tx) => {
    const normalizedPayload = buildNormalizedPayloadWithCalculatedSummary(
      payloadWithScoreTable,
      calculatedSummaryNumbers,
      linkedTestSet,
      calculatedAttendance
    );

    const commonSubjectRuleCreateData = selectedCommonSubjects.map(
      (subjectLabel, index) => {
        const useAllSubjects =
          payload.subjectCalculationMode === "integrated"
            ? false
            : payload.commonUseAllSubjects?.[subjectLabel] === true;

        return {
          sortOrder: index,
          subjectLabel: toText(subjectLabel),
          useAllSubjects,
          reflectionCount: useAllSubjects
            ? 0
            : parseIntOrDefault(
                payload.commonReflectionCounts?.[subjectLabel],
                0
              ),
          weightPercent:
            payload.commonWeightMode === "by_rank"
              ? 100
              : parseFloatOrDefault(payload.commonWeights?.[subjectLabel], 100),
        };
      }
    );

    const gradeScoreRuleCreateData = Object.entries(payload.gradeScoreMap)
      .filter(([grade]) => Number.isFinite(Number(grade)))
      .map(([grade, score]) => ({
        grade: Number(grade),
        score: parseFloatOrDefault(score, 0),
      }))
      .sort((a, b) => a.grade - b.grade);

    const careerReflectionRuleCreateData = selectedCareerSubjects.map(
      (subjectLabel, index) => {
        const useAllSubjects =
          payload.careerUseAllSubjects?.[subjectLabel] === true;

        return {
          sortOrder: index,
          subjectLabel,
          reflectionCount: useAllSubjects
            ? 0
            : parseIntOrDefault(
                payload.careerReflectionCounts?.[subjectLabel],
                0
              ),
        };
      }
    );

    const careerAchievementScoreRuleCreateData = Object.entries(
      payload.careerAchievementScores
    ).map(([achievementLevel, score]) => ({
      achievementLevel: toText(achievementLevel),
      score: parseFloatOrDefault(score, 0),
    }));

    const attendanceScoreRuleCreateData = payload.attendanceRows.map(
      (row, index) => ({
        sortOrder: index,
        labelType:
          row.labelType === "fixed"
            ? UniversityConversionAttendanceLabelType.FIXED
            : row.labelType === "range"
            ? UniversityConversionAttendanceLabelType.RANGE
            : UniversityConversionAttendanceLabelType.ABOVE,
        label: normalizeOptionalText(row.label),
        upper:
          row.labelType === "range" ? parseIntOrDefault(row.upper, 0) : null,
        lower:
          row.labelType === "above" ? parseIntOrDefault(row.lower, 0) : null,
        score: parseFloatOrDefault(row.score, 0),
      })
    );

    if (payload.mode === "edit") {
      const targetRuleId = toText(payload.ruleId);

      const sourceRule = await tx.universityConversionRule.findUnique({
        where: {
          id: targetRuleId,
        },
        select: {
          id: true,
          previousRuleId: true,
          region: true,
          university: true,
          admissionType: true,
          admissionName: true,
          track: true,
          collegeName: true,
          recruitmentUnit: true,
        },
      });

      if (previousTargetValues) {
        previousTargetValues.region = toText(sourceRule?.region);
        previousTargetValues.university = toText(sourceRule?.university);
        previousTargetValues.admissionType = toText(sourceRule?.admissionType);
        previousTargetValues.admissionName = toText(sourceRule?.admissionName);
        previousTargetValues.track = toText(sourceRule?.track);
        previousTargetValues.collegeName = toText(sourceRule?.collegeName);
        previousTargetValues.recruitmentUnit = toText(sourceRule?.recruitmentUnit);
      }

      if (!sourceRule) {
        throw new Error("수정 대상 환산규칙을 찾을 수 없습니다.");
      }

      if (payload.action === "activate") {
        await tx.universityConversionRule.updateMany({
          where: {
            ruleGroupKey,
            isActive: true,
            NOT: {
              id: sourceRule.id,
            },
          },
          data: {
            isActive: false,
            status: UniversityConversionRuleStatus.INACTIVE,
          },
        });
      }

      const updatedRule = await tx.universityConversionRule.update({
        where: {
          id: sourceRule.id,
        },
        data: {
          ruleGroupKey,
          previousRuleId: sourceRule.previousRuleId,

          region: toText(payload.targetValues.region),
          university: toText(payload.targetValues.university),
          admissionType: toText(payload.targetValues.admissionType),
          admissionName: toText(payload.targetValues.admissionName),
          track: toText(payload.targetValues.track),
          collegeName: toText(payload.targetValues.collegeName),
          recruitmentUnit: toText(payload.targetValues.recruitmentUnit),

          mode: modeValue,
          action: actionValue,
          status: statusValue,
          isActive: payload.action === "activate",

          applyUnitWeight: payload.switches.applyUnitWeight,
          applyCommonWeight: payload.switches.applyCommonWeight,
          applyConvertedScore: payload.switches.applyConvertedScore,
          includeCommonSubjects: effectiveIncludeCommonSubjects,
          includeCareerSubjects: effectiveIncludeCareerSubjects,
          applyCareerBonus: payload.switches.applyCareerBonus,
          includeAttendance: payload.switches.includeAttendance,

          formulaName: normalizeOptionalText(payload.formulaName),
          formulaBody: normalizeOptionalText(payload.formulaBody),
          formulaMemo: normalizeOptionalText(payload.formulaMemo),

          careerAchievementFormulaName: normalizeOptionalText(
            payload.careerAchievementFormulaName
          ),
          careerAchievementFormulaBody: normalizeOptionalText(
            payload.careerAchievementFormulaBody
          ),

          linkedTestSetId: normalizeOptionalText(payload.testScoreLink.testSetId),
          linkedTestSetName: normalizeOptionalText(payload.testScoreLink.testSetName),
          linkedTestRowCount: normalizedPayload.testScoreLink.rowCount,
          attendanceIncluded: normalizedPayload.testScoreLink.attendanceIncluded,

          calculatedCommonScore: calculatedSummaryNumbers.commonScore,
          calculatedCareerContributionScore:
            calculatedSummaryNumbers.careerContributionScore,
          calculatedAttendanceScore: calculatedSummaryNumbers.attendanceScore,
          calculatedFinalScore: calculatedSummaryNumbers.finalScore,

          rawPayload: cloneJson(normalizedPayload),

          draftSavedAt: payload.action === "draft" ? now : null,
          reviewRequestedAt: payload.action === "review" ? now : null,
          activatedAt: payload.action === "activate" ? now : null,

          commonSubjectRules: {
            deleteMany: {},
            create: commonSubjectRuleCreateData,
          },
          gradeScoreRules: {
            deleteMany: {},
            create: gradeScoreRuleCreateData,
          },
          careerReflectionRules: {
            deleteMany: {},
            create: careerReflectionRuleCreateData,
          },
          careerAchievementScoreRules: {
            deleteMany: {},
            create: careerAchievementScoreRuleCreateData,
          },
          attendanceScoreRules: {
            deleteMany: {},
            create: attendanceScoreRuleCreateData,
          },
        },
        select: {
          id: true,
          mode: true,
          action: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          region: true,
          university: true,
          admissionType: true,
          admissionName: true,
          track: true,
          collegeName: true,
          recruitmentUnit: true,
        },
      });

      await syncScoreTablePayloadForRule(tx, updatedRule.id, normalizedPayload);

      return updatedRule;
    }

    const versionAggregate = await tx.universityConversionRule.aggregate({
      where: {
        ruleGroupKey,
      },
      _max: {
        version: true,
      },
    });

    const nextVersion = (versionAggregate._max.version ?? 0) + 1;

    if (payload.action === "activate") {
      await tx.universityConversionRule.updateMany({
        where: {
          ruleGroupKey,
          isActive: true,
        },
        data: {
          isActive: false,
          status: UniversityConversionRuleStatus.INACTIVE,
        },
      });
    }

    const createdRule = await tx.universityConversionRule.create({
      data: {
        ruleGroupKey,
        version: nextVersion,
        previousRuleId: null,

        region: toText(payload.targetValues.region),
        university: toText(payload.targetValues.university),
        admissionType: toText(payload.targetValues.admissionType),
        admissionName: toText(payload.targetValues.admissionName),
        track: toText(payload.targetValues.track),
        collegeName: toText(payload.targetValues.collegeName),
        recruitmentUnit: toText(payload.targetValues.recruitmentUnit),

        mode: modeValue,
        action: actionValue,
        status: statusValue,
        isActive: payload.action === "activate",

        applyUnitWeight: payload.switches.applyUnitWeight,
        applyCommonWeight: payload.switches.applyCommonWeight,
        applyConvertedScore: payload.switches.applyConvertedScore,
        includeCommonSubjects: effectiveIncludeCommonSubjects,
        includeCareerSubjects: effectiveIncludeCareerSubjects,
        applyCareerBonus: payload.switches.applyCareerBonus,
        includeAttendance: payload.switches.includeAttendance,

        formulaName: normalizeOptionalText(payload.formulaName),
        formulaBody: normalizeOptionalText(payload.formulaBody),
        formulaMemo: normalizeOptionalText(payload.formulaMemo),

        careerAchievementFormulaName: normalizeOptionalText(
          payload.careerAchievementFormulaName
        ),
        careerAchievementFormulaBody: normalizeOptionalText(
          payload.careerAchievementFormulaBody
        ),

        linkedTestSetId: normalizeOptionalText(payload.testScoreLink.testSetId),
        linkedTestSetName: normalizeOptionalText(payload.testScoreLink.testSetName),
        linkedTestRowCount: normalizedPayload.testScoreLink.rowCount,
        attendanceIncluded: normalizedPayload.testScoreLink.attendanceIncluded,

        calculatedCommonScore: calculatedSummaryNumbers.commonScore,
        calculatedCareerContributionScore:
          calculatedSummaryNumbers.careerContributionScore,
        calculatedAttendanceScore: calculatedSummaryNumbers.attendanceScore,
        calculatedFinalScore: calculatedSummaryNumbers.finalScore,

        rawPayload: cloneJson(normalizedPayload),

        draftSavedAt: payload.action === "draft" ? now : null,
        reviewRequestedAt: payload.action === "review" ? now : null,
        activatedAt: payload.action === "activate" ? now : null,

        commonSubjectRules: {
          create: commonSubjectRuleCreateData,
        },

        gradeScoreRules: {
          create: gradeScoreRuleCreateData,
        },

        careerReflectionRules: {
          create: careerReflectionRuleCreateData,
        },

        careerAchievementScoreRules: {
          create: careerAchievementScoreRuleCreateData,
        },

        attendanceScoreRules: {
          create: attendanceScoreRuleCreateData,
        },
      },
      select: {
        id: true,
        mode: true,
        action: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        region: true,
        university: true,
        admissionType: true,
        admissionName: true,
        track: true,
        collegeName: true,
        recruitmentUnit: true,
      },
    });

    await syncScoreTablePayloadForRule(tx, createdRule.id, normalizedPayload);

    return createdRule;
  }, PRISMA_INTERACTIVE_TX_OPTIONS);

  return {
    ruleId: saved.id,
    mode: payload.mode,
    action: payload.action,
    status:
      payload.action === "draft"
        ? "draft"
        : payload.action === "review"
        ? "review_requested"
        : "active",
    savedAt: saved.updatedAt.toISOString(),
    targetValues: {
      region: saved.region,
      university: saved.university,
      admissionType: saved.admissionType,
      admissionName: saved.admissionName,
      track: saved.track,
      collegeName: saved.collegeName,
      recruitmentUnit: saved.recruitmentUnit,
    },
    activatedRuleId: payload.action === "activate" ? saved.id : null,
    affectedScopes: dedupeAffectedScopes(
      previousTargetValues
        ? [previousTargetValues, payload.targetValues]
        : [payload.targetValues]
    ),
  };
}

function getSuccessMessage(action: SaveAction, mode: "create" | "edit") {
  if (action === "draft") {
    return "임시저장되었습니다.";
  }

  if (action === "review") {
    return "검수요청이 저장되었습니다.";
  }

  if (mode === "edit") {
    return "수정 후 다시 활성화되었습니다.";
  }

  return "활성화 되었습니다.";
}

function jsonError(
  message: string,
  status = 400,
  fieldErrors?: Record<string, string>
) {
  const body: ApiErrorResponse = {
    success: false,
    message,
    ...(fieldErrors ? { fieldErrors } : {}),
  };

  return NextResponse.json(body, { status });
}

function resolveStatusFilter(
  value: string
): UniversityConversionRuleStatus | null {
  switch (value) {
    case "DRAFT":
      return UniversityConversionRuleStatus.DRAFT;
    case "REVIEW_REQUESTED":
      return UniversityConversionRuleStatus.REVIEW_REQUESTED;
    case "ACTIVE":
      return UniversityConversionRuleStatus.ACTIVE;
    case "INACTIVE":
      return UniversityConversionRuleStatus.INACTIVE;
    default:
      return null;
  }
}

async function handleDelete(request: NextRequest) {
  const ruleId = toText(request.nextUrl.searchParams.get("ruleId"));

  if (!ruleId) {
    return jsonError("삭제할 ruleId가 필요합니다.", 400);
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existingRule = await tx.universityConversionRule.findUnique({
        where: { id: ruleId },
        select: {
          id: true,
          isActive: true,
        },
      });

      if (!existingRule) {
        return {
          ok: false as const,
          status: 404,
          message: "삭제할 환산규칙을 찾을 수 없습니다.",
        };
      }

      if (!existingRule.isActive) {
        return {
          ok: false as const,
          status: 400,
          message: "활성 규칙만 이 페이지에서 삭제할 수 있습니다.",
        };
      }

      await tx.universityConversionRule.updateMany({
        where: {
          previousRuleId: ruleId,
        },
        data: {
          previousRuleId: null,
        },
      });

      await tx.universityConversionRule.update({
        where: { id: ruleId },
        data: {
          commonSubjectRules: { deleteMany: {} },
          gradeScoreRules: { deleteMany: {} },
          careerReflectionRules: { deleteMany: {} },
          careerAchievementScoreRules: { deleteMany: {} },
          attendanceScoreRules: { deleteMany: {} },
        },
      });

      await tx.universityConversionRule.delete({
        where: { id: ruleId },
      });

      return {
        ok: true as const,
        status: 200,
        message: "활성 규칙이 완전히 삭제되었습니다.",
      };
    }, PRISMA_INTERACTIVE_TX_OPTIONS);

    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return NextResponse.json(
      {
        success: true,
        message: result.message,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[DELETE /api/admin/university-conversion] error:", error);

    return jsonError(
      error instanceof Error
        ? error.message
        : "환산규칙 삭제 중 서버 오류가 발생했습니다.",
      500
    );
  }
}


async function recalculateAllActiveRuleScoresForAllStudents(): Promise<BulkRecalculationSummary> {
  const activeRules = await prisma.universityConversionRule.findMany({
    where: {
      status: UniversityConversionRuleStatus.ACTIVE,
      isActive: true,
    },
    select: {
      region: true,
      university: true,
      admissionType: true,
      admissionName: true,
      track: true,
      collegeName: true,
      recruitmentUnit: true,
    },
  });

  if (activeRules.length === 0) {
    return {
      affectedAdmissionResultCount: 0,
      affectedStudentCount: 0,
      updatedCount: 0,
      clearedCount: 0,
      noLockedRecordCount: 0,
      noRuleCount: 0,
      invalidPayloadCount: 0,
      zeroOrEmptyScoreCount: 0,
      errorCount: 0,
    };
  }

  return recalculateStudentAdmissionAnalysesForActivatedRule(
    activeRules.map((rule) => ({
      region: rule.region,
      university: rule.university,
      admissionType: rule.admissionType,
      admissionName: rule.admissionName,
      track: rule.track,
      collegeName: rule.collegeName,
      recruitmentUnit: rule.recruitmentUnit,
    }))
  );
}

async function handleMutation(
  request: NextRequest,
  method: "POST" | "PUT"
) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonError("요청 본문(JSON)을 읽을 수 없습니다.", 400);
  }

  if (isRecord(body) && body.command === "apply_active_rules_to_all_students") {
    try {
      const recalculationSummary =
        await recalculateAllActiveRuleScoresForAllStudents();

      return NextResponse.json(
        {
          success: true,
          message: `활성규칙 일괄 적용이 완료되었습니다. 대상 모집단위 ${recalculationSummary.affectedAdmissionResultCount}건, 학생 ${recalculationSummary.affectedStudentCount}명 기준으로 ${recalculationSummary.updatedCount}건을 저장했고 ${recalculationSummary.clearedCount}건의 기존 점수를 정리했습니다.`,
          summary: recalculationSummary,
        },
        { status: 200 }
      );
    } catch (error) {
      console.error(
        "[POST /api/admin/university-conversion] apply_active_rules_to_all_students error:",
        error
      );

      return jsonError(
        error instanceof Error
          ? error.message
          : "활성규칙 일괄 적용 중 서버 오류가 발생했습니다.",
        500
      );
    }
  }

  const payload = normalizeIncomingPayload(body);

  if (!payload) {
    return jsonError("요청 본문 형식이 올바르지 않습니다.", 400);
  }

  if (method === "POST" && payload.mode !== "create") {
    return jsonError("POST 요청의 mode는 create 여야 합니다.", 400);
  }

  if (method === "PUT" && payload.mode !== "edit") {
    return jsonError("PUT 요청의 mode는 edit 여야 합니다.", 400);
  }

  const validation = validatePayload(payload);

  if (!validation.valid) {
    return jsonError("입력값 검증에 실패했습니다.", 400, validation.fieldErrors);
  }

  try {
    const saved = await persistUniversityConversionRule(payload);

    if (payload.action === "activate") {
      const recalculationSummary =
        await recalculateStudentAdmissionAnalysesForActivatedRule(
          saved.affectedScopes
        );

      console.info(
        "[POST/PUT /api/admin/university-conversion] bulk recalculation completed",
        {
          ruleId: saved.activatedRuleId,
          affectedScopes: saved.affectedScopes,
          recalculationSummary,
        }
      );
    }

    const response: ApiSuccessResponse = {
      success: true,
      message: getSuccessMessage(payload.action, payload.mode),
      data: {
        ruleId: saved.ruleId,
        mode: saved.mode,
        action: saved.action,
        status: saved.status,
        savedAt: saved.savedAt,
        targetValues: saved.targetValues,
      },
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error(`[${method} /api/admin/university-conversion] error:`, error);

    return jsonError(
      error instanceof Error
        ? error.message
        : "환산규칙 저장 중 서버 오류가 발생했습니다.",
      500
    );
  }
}

async function handleGet(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;

  const ruleId = toText(searchParams.get("ruleId"));
  const onlyActive =
    searchParams.get("onlyActive") === "true" ||
    searchParams.get("view") === "active";

  const keyword = toText(searchParams.get("keyword") ?? searchParams.get("q"));
  const region = toText(searchParams.get("region"));
  const university = toText(searchParams.get("university"));
  const admissionType = toText(searchParams.get("admissionType"));
  const admissionName = toText(searchParams.get("admissionName"));
  const track = toText(searchParams.get("track"));
  const collegeName = toText(searchParams.get("collegeName"));
  const recruitmentUnit = toText(searchParams.get("recruitmentUnit"));
  const statusFilter = resolveStatusFilter(
    toText(searchParams.get("status")).toUpperCase()
  );

  try {
    if (ruleId) {
      const rule = await prisma.universityConversionRule.findUnique({
        where: {
          id: ruleId,
        },
        include: ruleDetailInclude,
      });

      if (!rule) {
        return jsonError("환산규칙을 찾을 수 없습니다.", 404);
      }

      const resolvedScoreTablePayload = await resolveScoreTablePayloadByRuleId(
        prisma,
        rule.id
      );

      return NextResponse.json(
        {
          success: true,
          data: mapRuleDetail(rule, resolvedScoreTablePayload),
        },
        {
          status: 200,
          headers: {
            "Cache-Control": "no-store, max-age=0",
          },
        }
      );
    }

    const andFilters: Prisma.UniversityConversionRuleWhereInput[] = [];

    if (onlyActive) {
      andFilters.push({ isActive: true });
    }

    if (statusFilter) {
      andFilters.push({ status: statusFilter });
    }

    if (region) {
      andFilters.push({ region });
    }

    if (university) {
      andFilters.push({ university });
    }

    if (admissionType) {
      andFilters.push({ admissionType });
    }

    if (admissionName) {
      andFilters.push({ admissionName });
    }

    if (track) {
      andFilters.push({ track });
    }

    if (collegeName) {
      andFilters.push({ collegeName });
    }

    if (recruitmentUnit) {
      andFilters.push({ recruitmentUnit });
    }

    if (keyword) {
      andFilters.push({
        OR: [
          { region: { contains: keyword } },
          { university: { contains: keyword } },
          { admissionType: { contains: keyword } },
          { admissionName: { contains: keyword } },
          { track: { contains: keyword } },
          { collegeName: { contains: keyword } },
          { recruitmentUnit: { contains: keyword } },
        ],
      });
    }

    const where: Prisma.UniversityConversionRuleWhereInput =
      andFilters.length > 0 ? { AND: andFilters } : {};

    const rules = await prisma.universityConversionRule.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { version: "desc" }],
      select: {
        id: true,
        ruleGroupKey: true,
        version: true,
        previousRuleId: true,
        region: true,
        university: true,
        admissionType: true,
        admissionName: true,
        track: true,
        collegeName: true,
        recruitmentUnit: true,
        mode: true,
        action: true,
        status: true,
        isActive: true,
        linkedTestSetId: true,
        linkedTestSetName: true,
        linkedTestRowCount: true,
        attendanceIncluded: true,
        calculatedFinalScore: true,
        createdAt: true,
        updatedAt: true,
        activatedAt: true,
      },
    });

    const refreshedSummaries = await refreshActiveRuleCalculatedSummariesForList(
      rules.filter((rule) => rule.isActive).map((rule) => rule.id)
    );

    return NextResponse.json(
      {
        success: true,
        data: {
          total: rules.length,
          rows: rules.map((rule) => {
            const refreshed = refreshedSummaries.get(rule.id);

            if (!refreshed) {
              return mapRuleListItem(rule);
            }

            return mapRuleListItem({
              ...rule,
              linkedTestRowCount: refreshed.linkedTestRowCount,
              attendanceIncluded: refreshed.attendanceIncluded,
              calculatedFinalScore: refreshed.calculatedFinalScore,
              updatedAt: refreshed.updatedAt,
            });
          }),
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/admin/university-conversion] error:", error);

    return jsonError(
      error instanceof Error
        ? error.message
        : "환산규칙 조회 중 서버 오류가 발생했습니다.",
      500
    );
  }
}

export async function GET(request: NextRequest) {
  return handleGet(request);
}

export async function POST(request: NextRequest) {
  return handleMutation(request, "POST");
}

export async function PUT(request: NextRequest) {
  return handleMutation(request, "PUT");
}

export async function DELETE(request: NextRequest) {
  return handleDelete(request);
}
