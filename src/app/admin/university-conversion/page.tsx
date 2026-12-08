"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import ScoreTableUploadSection from "@/app/admin/university-conversion/_components/ScoreTableUploadSection";

type CommonSubjectItem = {
  label: string;
  subTag?: string;
};

type CommonSubjectSelections = Record<string, boolean>;
type CommonUseAllSubjects = Record<string, boolean>;
type CommonReflectionCounts = Record<string, string>;
type CommonWeights = Record<string, string>;
type CommonRankWeights = Record<string, string>;
type CommonWeightMode = "by_subject" | "by_rank";
type CommonSelectionMode = "per_subject_count" | "top_n_across_selected_subjects";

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
type CareerSelectionMode = "per_subject_count" | "top_n_across_selected_subjects";
type CareerAchievementScoreMode = "direct_score" | "ratio_grade";
type CareerAchievementAutoGradeMode = "manual" | "fixed_ratio_percentile_auto";
type CareerAchievementAutoGradeRatios = {
  A: string;
  B: string;
  C: string;
};
type AchievementRatioScoreRow = {
  grade: string;
  ratio: string;
  score: string;
};

type AttendanceRowType = "fixed" | "range" | "above";
type SocialScienceSelectionMode = "combined_subjects" | "best_group";
type CareerSocialScienceSelectionMode = "separate" | "best_group";
type SubjectCalculationMode = "integrated" | "separate_weighted";
type IntegratedSelectionMode = "count_limit" | "all_selected";
type FinalFormulaValueKey =
  | "commonScore"
  | "careerScore"
  | "attendanceScore"
  | "creditSum";

type AttendanceRow = {
  id: string;
  labelType: AttendanceRowType;
  label?: string;
  upper?: string;
  lower?: string;
  score: string;
};

type TestScoreRow = {
  academicTerm: string;
  subjectGroup: string;
  completionType: string;
  subjectName: string;
  credits: string;
  rawScore: string;
  averageScore: string;
  standardDeviation: string;
  achievement: string;
  grade: string;
  achievementARatio: string;
  achievementBRatio: string;
  achievementCRatio: string;
};

type TestScoreAttendance = {
  absenceDays?: string;
  lateness?: string;
  earlyLeave?: string;
  outing?: string;
} | null;

type TestScoreApiResponse = {
  success: boolean;
  testSetId?: string | null;
  testSetName?: string;
  rows?: TestScoreRow[];
  attendance?: TestScoreAttendance;
  message?: string;
  errorCode?:
    | "AUTH_MISSING"
    | "AUTH_INVALID"
    | "AUTH_USER_NOT_FOUND"
    | "UNKNOWN_ERROR"
    | "INTERNAL_ERROR"
    | string;
};

type AdmissionTargetCatalogRow = {
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
};

type AdmissionTargetOptionsApiResponse = {
  success: boolean;
  rows?: AdmissionTargetCatalogRow[];
  message?: string;
};

type ConversionSummaryItem = {
  label: string;
  value: string;
  tone: "slate" | "blue";
  helper?: string;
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

type SaveMessageState = { type: "success" | "error"; text: string } | null;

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
  commonSubjectSelections: CommonSubjectSelections;
  commonUseAllSubjects: CommonUseAllSubjects;
  commonReflectionCounts: CommonReflectionCounts;
  commonWeights: CommonWeights;
  commonWeightMode: CommonWeightMode;
  commonRankWeights: CommonRankWeights;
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

type SaveUniversityConversionResponse = {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  data?: {
    ruleId: string;
    mode: "create" | "edit";
    action: SaveAction;
    status: "draft" | "review_requested" | "active" | "inactive";
    savedAt: string;
    targetValues: TargetValues;
  };
};

type CalculatedSummarySnapshot = {
  commonScore: string;
  careerContributionScore: string;
  attendanceScore: string;
  finalScore: string;
};

type BulkApplyActiveRulesResponse = {
  success: boolean;
  message?: string;
  summary?: {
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
};

type RuleDetailApiResponse = {
  success: boolean;
  message?: string;
  data?: {
    ruleId: string;
    ruleGroupKey: string;
    version: number;
    previousRuleId: string | null;
    mode: "create" | "edit";
    action: "draft" | "review" | "activate";
    status: "draft" | "review_requested" | "active" | "inactive";
    isActive: boolean;
    targetValues: TargetValues;

    subjectCalculationMode?: SubjectCalculationMode;
    integratedSelectionMode?: IntegratedSelectionMode;
    integratedTotalReflectionCount?: string;
    integratedMaxCareerReflectionCount?: string;
    integratedMaxPerSubjectReflectionCount?: string;
    integratedKoreanEnglishMathReflectionCount?: string;
    integratedKoreanMathReflectionCount?: string;

    commonSubjectSelections?: Record<string, boolean>;
    commonUseAllSubjects?: Record<string, boolean>;
    commonReflectionCounts: Record<string, string>;
    commonWeights: Record<string, string>;
    commonWeightMode?: CommonWeightMode;
    commonRankWeights?: Record<string, string>;
    commonSelectionMode?: CommonSelectionMode;
    commonTopReflectionCount?: string;
    commonMaxPerSubjectReflectionCount?: string;
    gradeScoreMap: Record<string, string>;

    careerSubjectSelections?: Record<string, boolean>;
    careerUseAllSubjects?: Record<string, boolean>;
    careerReflectionCounts?: Record<string, string>;
    careerSelectionMode?: CareerSelectionMode;
    careerTopReflectionCount?: string;

    careerAchievementScores: Record<string, string>;
    careerAchievementFormulaName: string;
    careerAchievementFormulaBody: string;
    careerAchievementScoreMode?: CareerAchievementScoreMode;
    careerAchievementAutoGradeMode?: CareerAchievementAutoGradeMode;
    careerAchievementAutoGradeRatios?: CareerAchievementAutoGradeRatios;
    achievementRatioScoreRows?: AchievementRatioScoreRow[];

    attendanceRows: AttendanceRow[];
    formulaName: string;
    formulaBody: string;
    formulaMemo: string;

    scoreTableBinding?: Partial<ScoreTableBindingPayload>;
    scoreTableRows?: Array<Partial<ScoreTableRowPayload>>;

    applyCustomCommonFormula: boolean;
    commonCustomFormulaBody: string;

    socialScienceSelectionMode?: SocialScienceSelectionMode;
    careerSocialScienceSelectionMode?: CareerSocialScienceSelectionMode;
    includeSecondForeignLanguageInEnglish?: boolean;
    includeKoreanHistoryInSocial?: boolean;
    includeKoreanHistoryInSocialScience?: boolean;
    includeKoreanHistoryInSocialWhenBestGroup?: boolean;

    switches: {
      applyUnitWeight: boolean;
      applyCommonWeight: boolean;
      applyConvertedScore: boolean;
      includeCommonGeneralSubjects?: boolean;
      includeCommonSubjects?: boolean;
      includeRegularElectiveSubjects?: boolean;
      includeCareerSubjects: boolean;
      includeCareerSelectionSubjects?: boolean;
      includeSpecializedSubjects?: boolean;
      applyCareerBonus: boolean;
      includeAttendance: boolean;
      careerMissingSubjectScoreAsZero?: boolean;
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

    careerGroupSettings?: {
      enabled?: boolean;
      useAllSubjects?: boolean;
      reflectionCount?: string;
    };
    useMixedSelectionMode?: boolean;
    mixedTotalReflectionCount?: string;
    mixedMaxCareerSpecializedCount?: string;
  };
};

const commonSubjects: CommonSubjectItem[] = [
  { label: "국어" },
  { label: "수학" },
  { label: "영어", subTag: "제2외국어 선택 반영" },
  { label: "사회", subTag: "한국사 선택 반영" },
  { label: "과학" },
  { label: "사회/과학", subTag: "통합/우수교과" },
  { label: "한국사" },
  { label: "기타과목" },
];

const careerSubjectKeys: CareerSubjectKey[] = [
  "국어",
  "수학",
  "영어",
  "사회",
  "과학",
  "기타과목",
];

const gradeLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const defaultAttendanceRows: AttendanceRow[] = [
  { id: "fixed-0", labelType: "fixed", label: "0일", score: "0" },
  { id: "range-2", labelType: "range", upper: "2", score: "-1" },
  { id: "range-5", labelType: "range", upper: "5", score: "-2" },
  { id: "range-10", labelType: "range", upper: "10", score: "-3" },
  { id: "range-15", labelType: "range", upper: "15", score: "-4" },
  { id: "above-16", labelType: "above", lower: "16", score: "-5" },
];

const initialTargetValues: TargetValues = {
  region: "",
  university: "",
  admissionType: "",
  admissionName: "",
  track: "",
  collegeName: "",
  recruitmentUnit: "",
};

const DEFAULT_SCORE_TABLE_BINDING: ScoreTableBindingPayload = {
  applyMode: "NONE",
  sourceMetric: "INTEGRATED_AVERAGE_SCORE",
  baseColumn: "SCORE_1000",
};

function getDefaultScoreTableSourceMetric(
  mode: SubjectCalculationMode
): ScoreTableSourceMetric {
  return mode === "integrated" ? "INTEGRATED_AVERAGE_SCORE" : "COMMON_SCORE";
}

const commonSubjectKeys = commonSubjects.map((subject) => subject.label);
const commonRankWeightKeys = Array.from(
  { length: commonSubjectKeys.length },
  (_, index) => String(index + 1)
);

const commonSubjectProcessingOrder = [
  "국어",
  "수학",
  "영어",
  "한국사",
  "사회",
  "과학",
  "사회/과학",
  "기타과목",
] as const;

const careerSubjectProcessingOrder: CareerSubjectKey[] = [
  "국어",
  "수학",
  "영어",
  "사회",
  "과학",
  "기타과목",
];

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
const INTEGRATED_COUNT_LIMIT_GUIDE_TEXT =
  "선택된 공통/일반선택·진로/전문교과를 하나의 풀로 보되, 전체 반영과목수에 '전과목'을 입력하면 공통/일반선택은 선택 교과 전과목을 반영하고 진로선택/전문교과는 최대 과목수 기준으로 선발합니다. 예: 전체 반영과목수='전과목', 진로선택/전문교과 최대 과목수=3, 나머지 0이면 공통/일반선택 선택 교과 전과목 + 진로선택/전문교과 최대 3과목을 반영합니다. 숫자를 입력하면 전체 통합 상위 과목 수 기준으로 선발하며, 공통·일반선택 교과별 최대 반영 과목수를 1 이상 입력하면 공통·일반선택 각 교과에서 반영 가능한 최대 과목 수도 함께 제한합니다. 또한 국어·영어·수학 전체 상위 반영 과목수를 입력하면 통합 전체 선발 과목 안에서 국어·영어·수학에 배정되는 최대 과목 수를 제한합니다.";
const DEFAULT_CAREER_SELECTION_MODE: CareerSelectionMode =
  "per_subject_count";
const DEFAULT_CAREER_TOP_REFLECTION_COUNT = "3";
const DEFAULT_COMMON_SELECTION_MODE: CommonSelectionMode =
  "per_subject_count";
const DEFAULT_COMMON_WEIGHT_MODE: CommonWeightMode = "by_subject";
const DEFAULT_COMMON_TOP_REFLECTION_COUNT = "3";
const DEFAULT_COMMON_MAX_PER_SUBJECT_REFLECTION_COUNT = "0";

const DEFAULT_SEPARATE_FORMULA_BODY =
  "공통/일반선택 반영점수 + 진로선택/전문교과 반영점수 + 출결 반영점수";

const DEFAULT_INTEGRATED_FORMULA_BODY =
  "통합 교과 반영점수 + 출결 반영점수";

const LEGACY_DEFAULT_SEPARATE_FORMULA_BODY =
  "공통/일반선택 반영점수 + 진로선택/전문교과 반영점수 + ((출결 반영점수 / 100) * 4.1)";

const LEGACY_DEFAULT_INTEGRATED_FORMULA_BODY =
  "통합 교과 반영점수 + ((출결 반영점수 / 100) * 4.1)";

const LEGACY_DEFAULT_OLD_INTEGRATED_FORMULA_BODY =
  "공통/일반선택 반영점수 + 출결 반영점수";

const initialGradeScoreMap: Record<number, string> = {
  1: "100",
  2: "98",
  3: "96",
  4: "94",
  5: "90",
  6: "85",
  7: "80",
  8: "75",
  9: "70",
};

const initialCareerAchievementScores: Record<string, string> = {
  A: "100",
  B: "85",
  C: "70",
};

const FIXED_ACHIEVEMENT_RATIO_BY_GRADE: Record<number, string> = {
  1: "0~4%",
  2: "4.1~11.0%",
  3: "11.1~23.0%",
  4: "23.1~40.0%",
  5: "40.1~60.0%",
  6: "60.1~77.0%",
  7: "77.1~89.0%",
  8: "89.1~96.0%",
  9: "96.1~100%",
};

const initialAchievementRatioScoreRows: AchievementRatioScoreRow[] = gradeLevels.map(
  (grade) => ({
    grade: String(grade),
    ratio: FIXED_ACHIEVEMENT_RATIO_BY_GRADE[grade] ?? "",
    score: initialGradeScoreMap[grade],
  })
);

const initialCareerAchievementAutoGradeRatios: CareerAchievementAutoGradeRatios = {
  A: "",
  B: "",
  C: "",
};

const DEFAULT_CAREER_ACHIEVEMENT_AUTO_GRADE_MODE: CareerAchievementAutoGradeMode =
  "manual";

const DEFAULT_CAREER_ACHIEVEMENT_AUTO_FORMULA_BODY = `A = 1등급
B = 성취도 A의 비율 + (성취도 A의 비율 + 성취도 B의 비율)/100 에 해당하는 석차등급
C = 성취도 A의 비율 + 성취도 B의 비율 + (성취도 A의 비율 + 성취도 B의 비율 + 성취도 C의 비율)/100 에 해당하는 석차등급`;

const INITIAL_CAREER_ACHIEVEMENT_FORMULA_NAME = "성취도 환산식";
const INITIAL_FORMULA_NAME = "기본 환산 계산식";

const SECOND_FOREIGN_LANGUAGE_GROUPS = ["제2외국어", "외국어"];
const SECOND_FOREIGN_LANGUAGE_AMBIGUOUS_GROUPS = ["제2외국어/한문"];
const SECOND_FOREIGN_LANGUAGE_KEYWORDS = [
  "일본어",
  "중국어",
  "독일어",
  "프랑스어",
  "스페인어",
  "러시아어",
  "아랍어",
  "베트남어",
];

const FINAL_FORMULA_TOKEN_ALIASES: Record<
  FinalFormulaValueKey,
  readonly string[]
> = {
  commonScore: [
    "통합 교과 반영점수",
    "통합교과반영점수",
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
  ],
};

function createBooleanMap<T extends string>(
  keys: readonly T[],
  defaultValue = false
): Record<T, boolean> {
  return Object.fromEntries(
    keys.map((key) => [key, defaultValue])
  ) as Record<T, boolean>;
}

function createStringMap<T extends string>(
  keys: readonly T[],
  defaultValue = ""
): Record<T, string> {
  return Object.fromEntries(keys.map((key) => [key, defaultValue])) as Record<
    T,
    string
  >;
}

function createRowMap<T extends string>(
  keys: readonly T[]
): Record<T, TestScoreRow[]> {
  return Object.fromEntries(
    keys.map((key) => [key, [] as TestScoreRow[]])
  ) as Record<T, TestScoreRow[]>;
}

function getDefaultFormulaBody(mode: SubjectCalculationMode) {
  return mode === "integrated"
    ? DEFAULT_INTEGRATED_FORMULA_BODY
    : DEFAULT_SEPARATE_FORMULA_BODY;
}

function mergeBooleanMap<T extends string>(
  base: Record<T, boolean>,
  incoming?: Partial<Record<T, boolean>> | null
) {
  return {
    ...base,
    ...(incoming ?? {}),
  };
}

function mergeStringMap<T extends string>(
  base: Record<T, string>,
  incoming?: Partial<Record<T, string>> | null
) {
  return {
    ...base,
    ...(incoming ?? {}),
  };
}

const emptyCommonReflectionCounts: CommonReflectionCounts =
  createStringMap(commonSubjectKeys, "");

const emptyCommonWeights: CommonWeights = createStringMap(commonSubjectKeys, "");

const initialCommonReflectionCounts: CommonReflectionCounts = {
  국어: "3",
  수학: "3",
  영어: "3",
  사회: "2",
  과학: "2",
  "사회/과학": "2",
  한국사: "1",
  기타과목: "0",
};

const initialCommonWeights: CommonWeights = {
  국어: "100",
  수학: "100",
  영어: "100",
  사회: "100",
  과학: "100",
  "사회/과학": "100",
  한국사: "100",
  기타과목: "100",
};

const initialCommonRankWeights: CommonRankWeights = Object.fromEntries(
  commonRankWeightKeys.map((rankKey) => [rankKey, "100"])
) as CommonRankWeights;

const initialCommonSubjectSelections: CommonSubjectSelections = {
  국어: true,
  수학: true,
  영어: true,
  사회: true,
  과학: true,
  "사회/과학": false,
  한국사: false,
  기타과목: false,
};

const initialCommonUseAllSubjects: CommonUseAllSubjects =
  createBooleanMap(commonSubjectKeys, false);

const initialCareerSubjectSelections: CareerSubjectSelections = {
  국어: false,
  수학: false,
  영어: false,
  사회: false,
  과학: false,
  기타과목: false,
};

const initialCareerUseAllSubjects: CareerUseAllSubjects =
  createBooleanMap(careerSubjectKeys, false);

const initialCareerReflectionCounts: CareerReflectionCounts = {
  국어: "1",
  수학: "1",
  영어: "1",
  사회: "1",
  과학: "1",
  기타과목: "1",
};

function normalizeText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function uniqueStrings(values: string[]) {
  return Array.from(
    new Set(values.map((value) => value.trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, "ko"));
}

function normalizeAdmissionTargetRow(
  row: Partial<AdmissionTargetCatalogRow> | null | undefined
): AdmissionTargetCatalogRow | null {
  if (!row) return null;

  const normalized: AdmissionTargetCatalogRow = {
    region: normalizeText(row.region),
    university: normalizeText(row.university),
    admissionType: normalizeText(row.admissionType),
    admissionName: normalizeText(row.admissionName),
    track: normalizeText(row.track),
    collegeName: normalizeText(row.collegeName),
    recruitmentUnit: normalizeText(row.recruitmentUnit),
  };

  if (
    !normalized.region ||
    !normalized.university ||
    !normalized.admissionType
  ) {
    return null;
  }

  return normalized;
}

function dedupeAdmissionTargetRows(rows: AdmissionTargetCatalogRow[]) {
  const map = new Map<string, AdmissionTargetCatalogRow>();

  for (const row of rows) {
    const key = [
      row.region,
      row.university,
      row.admissionType,
      row.admissionName,
      row.track,
      row.collegeName,
      row.recruitmentUnit,
    ].join("||");

    if (!map.has(key)) {
      map.set(key, row);
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const left = [
      a.region,
      a.university,
      a.admissionType,
      a.admissionName,
      a.track,
      a.collegeName,
      a.recruitmentUnit,
    ].join(" ");
    const right = [
      b.region,
      b.university,
      b.admissionType,
      b.admissionName,
      b.track,
      b.collegeName,
      b.recruitmentUnit,
    ].join(" ");

    return left.localeCompare(right, "ko");
  });
}

function isCommonWeightMode(value: unknown): value is CommonWeightMode {
  return value === "by_subject" || value === "by_rank";
}

function normalizeCommonRankWeights(
  incoming?: Record<string, string> | null
): CommonRankWeights {
  const next = Object.fromEntries(
    commonRankWeightKeys.map((rankKey) => [rankKey, ""])
  ) as CommonRankWeights;

  for (const rankKey of commonRankWeightKeys) {
    const value = incoming?.[rankKey];
    if (typeof value === "string") {
      next[rankKey] = value;
      continue;
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      next[rankKey] = String(value);
    }
  }

  return next;
}

function parseNumber(value: string | null | undefined) {
  if (!value) return null;
  const cleaned = value.replace(/,/g, "").trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function getFriendlyTestScoreErrorMessage(
  status: number,
  json: TestScoreApiResponse
) {
  if (status === 401) {
    switch (json.errorCode) {
      case "AUTH_MISSING":
        return "테스트 성적 조회 세션을 찾지 못했습니다. 다른 브라우저/시크릿창이거나 주소(localhost, 127.0.0.1, 포트)가 달라 쿠키가 공유되지 않는 상태일 수 있습니다. 테스트 성적을 저장한 동일한 브라우저와 동일한 주소에서 다시 열어 주세요.";
      case "AUTH_INVALID":
        return "로그인 세션이 만료되었거나 유효하지 않습니다. 다시 로그인한 뒤 새로고침해 주세요.";
      case "AUTH_USER_NOT_FOUND":
        return "로그인 세션은 있으나 사용자 정보를 확인하지 못했습니다. 다시 로그인 후 다시 시도해 주세요.";
      default:
        if (json.message === "로그인이 필요합니다.") {
          return "테스트 성적 조회 세션을 확인하지 못했습니다. 다른 브라우저/시크릿창이거나 주소(localhost, 127.0.0.1, 포트)가 달라 쿠키가 공유되지 않는 상태일 수 있습니다.";
        }

        return json.message || "테스트 성적 조회 권한을 확인하지 못했습니다. 같은 브라우저 세션인지 확인해 주세요.";
    }
  }

  return json.message || "테스트 성적 데이터를 불러오지 못했습니다.";
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatScore(value: number) {
  return value.toFixed(2);
}

function normalizeCalculatedSummarySnapshot(
  incoming?: Partial<CalculatedSummarySnapshot> | null
): CalculatedSummarySnapshot {
  return {
    commonScore: normalizeText(incoming?.commonScore) || "0.00",
    careerContributionScore:
      normalizeText(incoming?.careerContributionScore) || "0.00",
    attendanceScore: normalizeText(incoming?.attendanceScore) || "0.00",
    finalScore: normalizeText(incoming?.finalScore) || "0.00",
  };
}

function normalizeAchievementRatioScoreRows(
  incoming?: AchievementRatioScoreRow[] | null,
  fallbackScoreMap?: Record<number, string>
) {
  const rowMap = new Map<number, AchievementRatioScoreRow>();

  for (const row of incoming ?? []) {
    const parsedGrade = parseNumber(row?.grade ?? "");
    if (parsedGrade == null) continue;
    const normalizedGrade = clamp(Math.round(parsedGrade), 1, 9);
    rowMap.set(normalizedGrade, {
      grade: String(normalizedGrade),
      ratio: typeof row?.ratio === "string" ? row.ratio.trim() : "",
      score: typeof row?.score === "string" ? row.score.trim() : "",
    });
  }

  return gradeLevels.map((grade) => {
    const matched = rowMap.get(grade);
    return {
      grade: String(grade),
      ratio: FIXED_ACHIEVEMENT_RATIO_BY_GRADE[grade] ?? "",
      score: matched?.score || fallbackScoreMap?.[grade] || "",
    };
  });
}

function normalizeCareerAchievementAutoGradeRatios(
  incoming?: Partial<CareerAchievementAutoGradeRatios> | null
): CareerAchievementAutoGradeRatios {
  return {
    A: typeof incoming?.A === "string" ? incoming.A.trim() : "",
    B: typeof incoming?.B === "string" ? incoming.B.trim() : "",
    C: typeof incoming?.C === "string" ? incoming.C.trim() : "",
  };
}

function resolveGradeFromAchievementPercentile(
  percentile: number,
  rows: AchievementRatioScoreRow[]
) {
  for (const row of rows) {
    const matches = row.ratio.match(/(\d+(?:\.\d+)?)\s*~\s*(\d+(?:\.\d+)?)\s*%?/);
    if (!matches) continue;

    const min = Number(matches[1]);
    const max = Number(matches[2]);

    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      continue;
    }

    if (percentile >= min && percentile <= max) {
      return String(clamp(Math.round(parseNumber(row.grade) ?? 0), 1, 9));
    }
  }

  return "";
}

function resolveAutoCareerAchievementGradeInputs(
  ratios: CareerAchievementAutoGradeRatios,
  rows: AchievementRatioScoreRow[]
): Record<string, string> {
  const aRatio = parseNumber(ratios.A ?? "");
  const bRatio = parseNumber(ratios.B ?? "");
  const cRatio = parseNumber(ratios.C ?? "");

  const result: Record<string, string> = {
    A: "1",
    B: "",
    C: "",
  };

  if (aRatio == null || bRatio == null || cRatio == null) {
    return result;
  }

  const bPercentile = aRatio + (aRatio + bRatio) / 100;
  const cPercentile = aRatio + bRatio + (aRatio + bRatio + cRatio) / 100;

  result.B = resolveGradeFromAchievementPercentile(bPercentile, rows);
  result.C = resolveGradeFromAchievementPercentile(cPercentile, rows);

  return result;
}

function resolveAchievementRatioConvertedScore(
  gradeInput: string,
  rows: AchievementRatioScoreRow[],
  fallbackScoreMap?: Record<number, string>
) {
  const parsedGrade = parseNumber(gradeInput);

  if (parsedGrade == null) {
    return null;
  }

  const normalizedGrade = clamp(Math.round(parsedGrade), 1, 9);
  const matchedRow = rows.find(
    (row) => parseNumber(row.grade) === normalizedGrade
  );
  const matchedScore = parseNumber(matchedRow?.score ?? "");

  if (matchedScore != null) {
    return matchedScore;
  }

  return fallbackScoreMap
    ? parseNumber(fallbackScoreMap[normalizedGrade])
    : null;
}

function resolveCareerAchievementScoreInputs(
  scoreMode: CareerAchievementScoreMode,
  inputScores: Record<string, string>,
  ratioRows: AchievementRatioScoreRow[],
  fallbackGradeScoreMap?: Record<number, string>
) {
  if (scoreMode === "ratio_grade") {
    return {
      A:
        resolveAchievementRatioConvertedScore(
          inputScores.A ?? "",
          ratioRows,
          fallbackGradeScoreMap
        )?.toString() ?? "",
      B:
        resolveAchievementRatioConvertedScore(
          inputScores.B ?? "",
          ratioRows,
          fallbackGradeScoreMap
        )?.toString() ?? "",
      C:
        resolveAchievementRatioConvertedScore(
          inputScores.C ?? "",
          ratioRows,
          fallbackGradeScoreMap
        )?.toString() ?? "",
    };
  }

  return { ...inputScores };
}

function getAchievementRatio(achievement: string) {
  switch (achievement.trim().toUpperCase()) {
    case "A":
      return 1;
    case "B":
      return 0.85;
    case "C":
      return 0.7;
    case "D":
      return 0.55;
    case "E":
      return 0.4;
    case "F":
      return 0.2;
    case "P":
      return 1;
    default:
      return null;
  }
}

function getAchievementPriority(achievement: string) {
  switch (achievement.trim().toUpperCase()) {
    case "A":
    case "P":
      return 1;
    case "B":
      return 2;
    case "C":
      return 3;
    case "D":
      return 4;
    case "E":
      return 5;
    case "F":
      return 6;
    default:
      return null;
  }
}

function getAttendanceBaseScore(
  absenceDays: number | null,
  rows: AttendanceRow[]
): number | null {
  if (absenceDays == null) return null;

  let previousUpperBound: number | null = null;

  for (const row of rows) {
    const score = parseNumber(row.score) ?? 0;

    if (row.labelType === "fixed") {
      const labelDays = parseNumber((row.label ?? "").replace("일", ""));
      if (labelDays != null) {
        if (absenceDays === labelDays) {
          return score;
        }
        previousUpperBound = labelDays;
      }
      continue;
    }

    if (row.labelType === "range") {
      const upper = parseNumber(row.upper);
      if (upper != null) {
        const lowerExclusive = previousUpperBound;
        const isWithinLowerBound =
          lowerExclusive == null || absenceDays > lowerExclusive;
        if (isWithinLowerBound && absenceDays <= upper) {
          return score;
        }
        previousUpperBound = upper;
      }
      continue;
    }

    if (row.labelType === "above") {
      const lower = parseNumber(row.lower);
      const lowerExclusiveFromInput =
        lower != null ? Math.max(0, lower - 1) : null;
      const lowerExclusiveCandidates = [
        previousUpperBound,
        lowerExclusiveFromInput,
      ].filter((value): value is number => value != null && Number.isFinite(value));
      const lowerExclusive =
        lowerExclusiveCandidates.length > 0
          ? Math.max(...lowerExclusiveCandidates)
          : null;

      if (lowerExclusive == null || absenceDays > lowerExclusive) {
        return score;
      }
    }
  }

  return null;
}

function getAttendancePreviousUpperBound(
  rows: AttendanceRow[],
  targetIndex: number
): number | null {
  for (let index = targetIndex - 1; index >= 0; index -= 1) {
    const row = rows[index];

    if (row.labelType === "range") {
      const upper = parseNumber(row.upper);
      if (upper != null) {
        return upper;
      }
    }

    if (row.labelType === "fixed") {
      const labelDays = parseNumber((row.label ?? "").replace("일", ""));
      if (labelDays != null) {
        return labelDays;
      }
    }
  }

  return null;
}

function getAttendanceDisplayLabel(
  row: AttendanceRow,
  index: number,
  rows: AttendanceRow[]
) {
  if (row.labelType === "fixed") {
    return row.label ?? "";
  }

  if (row.labelType === "range") {
    const upperText = row.upper?.trim() || "입력";
    const previousUpperBound = getAttendancePreviousUpperBound(rows, index);

    if (previousUpperBound == null) {
      return `${upperText}일 이하`;
    }

    return `${previousUpperBound}일 초과 ~ ${upperText}일 이하`;
  }

  const lowerText = row.lower?.trim() || "입력";
  const previousUpperBound = getAttendancePreviousUpperBound(rows, index);
  const lowerValue = parseNumber(row.lower ?? "");
  const lowerExclusiveCandidates = [
    previousUpperBound,
    lowerValue != null ? Math.max(0, lowerValue - 1) : null,
  ].filter((value): value is number => value != null && Number.isFinite(value));

  if (lowerExclusiveCandidates.length === 0) {
    return `${lowerText}일 이상`;
  }

  return `${Math.max(...lowerExclusiveCandidates)}일 초과`;
}

function getConvertedScoreFromGrade(
  grade: number | null,
  gradeScoreMap: Record<number, string>
) {
  if (grade == null) {
    return null;
  }

  const normalizedGrade = clamp(
    Math.round(grade),
    1,
    9
  ) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

  return parseNumber(gradeScoreMap[normalizedGrade]);
}

function normalizeSubjectGroupLabel(value: string) {
  return value.replace(/\s+/g, "").trim();
}

function normalizeCompletionTypeLabel(value: string) {
  return value.replace(/\s+/g, "").trim();
}

function getReflectionCount(value: string | null | undefined) {
  const parsed = parseNumber(value ?? "");
  if (parsed == null) return 0;
  return Math.max(0, Math.floor(parsed));
}

function isAllSubjectCountValue(value: string | null | undefined) {
  const normalized = normalizeText(value).replace(/\s+/g, "");
  return normalized === "전과목" || normalized === "전체";
}

function getIntegratedCountLimitValidationMessage(input: {
  integratedSelectionMode: IntegratedSelectionMode;
  integratedTotalReflectionCount: string;
  integratedMaxCareerReflectionCount: string;
  integratedMaxPerSubjectReflectionCount: string;
  integratedKoreanEnglishMathReflectionCount: string;
  integratedKoreanMathReflectionCount: string;
  integratedSelectedCommonSubjectLabelCount: number;
}) {
  if (input.integratedSelectionMode !== "count_limit") {
    return null;
  }

  const totalIsAllSubjects = isAllSubjectCountValue(
    input.integratedTotalReflectionCount
  );
  const totalReflectionCount = getReflectionCount(
    input.integratedTotalReflectionCount
  );
  const maxCareerReflectionCount = getReflectionCount(
    input.integratedMaxCareerReflectionCount
  );
  const maxPerSubjectReflectionCount = getReflectionCount(
    input.integratedMaxPerSubjectReflectionCount
  );
  const koreanEnglishMathReflectionCount = getReflectionCount(
    input.integratedKoreanEnglishMathReflectionCount
  );
  const koreanMathReflectionCount = getReflectionCount(
    input.integratedKoreanMathReflectionCount
  );

  if (!totalIsAllSubjects && totalReflectionCount <= 0) {
    return INTEGRATED_TOTAL_REFLECTION_COUNT_ERROR;
  }

  if (!totalIsAllSubjects && maxCareerReflectionCount > totalReflectionCount) {
    return INTEGRATED_MAX_CAREER_REFLECTION_COUNT_ERROR;
  }

  if (
    !totalIsAllSubjects &&
    koreanEnglishMathReflectionCount > totalReflectionCount
  ) {
    return INTEGRATED_KOREAN_ENGLISH_MATH_REFLECTION_COUNT_ERROR;
  }

  if (!totalIsAllSubjects && koreanMathReflectionCount > totalReflectionCount) {
    return INTEGRATED_KOREAN_MATH_REFLECTION_COUNT_ERROR;
  }

  if (
    !totalIsAllSubjects &&
    maxPerSubjectReflectionCount > 0 &&
    input.integratedSelectedCommonSubjectLabelCount > 0 &&
    maxPerSubjectReflectionCount * input.integratedSelectedCommonSubjectLabelCount <
      totalReflectionCount - maxCareerReflectionCount
  ) {
    return INTEGRATED_MAX_PER_SUBJECT_REFLECTION_COUNT_ERROR;
  }

  return null;
}

function buildIntegratedSelectionDescription(input: {
  subjectCalculationMode: SubjectCalculationMode;
  includeCommonGeneralSubjects: boolean;
  integratedSelectionMode: IntegratedSelectionMode;
  integratedTotalReflectionCount: string;
  integratedMaxCareerReflectionCount: string;
  integratedMaxPerSubjectReflectionCount: string;
  integratedKoreanEnglishMathReflectionCount: string;
  integratedKoreanMathReflectionCount: string;
}) {
  if (input.subjectCalculationMode !== "integrated") {
    return "분리 합산형에서는 공통/일반선택과 진로선택/전문교과를 각각 계산합니다.";
  }

  if (!input.includeCommonGeneralSubjects) {
    return input.integratedSelectionMode === "all_selected"
      ? "통합 선발형 / 공통·일반선택은 미반영하고 진로·전문교과만 선발 풀에 포함합니다."
      : "통합 선발형 / 공통·일반선택은 미반영하고 진로·전문교과만 선발 규칙에 따라 반영합니다.";
  }

  if (input.integratedSelectionMode === "all_selected") {
    return "통합 선발형 / 선택된 공통·일반선택·진로·전문교과 전체를 하나의 풀로 반영합니다.";
  }

  const totalIsAllSubjects = isAllSubjectCountValue(
    input.integratedTotalReflectionCount
  );
  const totalCount = getReflectionCount(input.integratedTotalReflectionCount);
  const maxCareerCount = getReflectionCount(
    input.integratedMaxCareerReflectionCount
  );
  const maxPerSubjectCount = getReflectionCount(
    input.integratedMaxPerSubjectReflectionCount
  );
  const koreanEnglishMathCount = getReflectionCount(
    input.integratedKoreanEnglishMathReflectionCount
  );
  const koreanMathCount = getReflectionCount(
    input.integratedKoreanMathReflectionCount
  );
  const perSubjectSuffix =
    maxPerSubjectCount > 0
      ? ` / 공통·일반선택 교과별 최대 ${maxPerSubjectCount}과목`
      : "";
  const koreanEnglishMathSuffix =
    koreanEnglishMathCount > 0
      ? ` / 국어·영어·수학 전체 최대 ${koreanEnglishMathCount}과목`
      : "";
  const koreanMathSuffix =
    koreanMathCount > 0
      ? ` / 국어·수학 전체 최대 ${koreanMathCount}과목`
      : "";

  if (totalIsAllSubjects) {
    if (maxCareerCount <= 0) {
      return `통합 선발형 / 공통·일반선택 전과목과 진로·전문교과 전과목을 함께 반영합니다.${perSubjectSuffix}${koreanEnglishMathSuffix}${koreanMathSuffix}`;
    }

    return `통합 선발형 / 공통·일반선택은 선택 교과 전과목, 진로·전문교과는 최대 ${maxCareerCount}과목을 반영합니다.${perSubjectSuffix}${koreanEnglishMathSuffix}${koreanMathSuffix}`;
  }

  if (maxCareerCount <= 0) {
    return `통합 선발형 / 공통·일반선택·진로·전문교과를 하나의 풀로 합산하고 상위 ${
      totalCount || 0
    }과목을 반영합니다${perSubjectSuffix}${koreanEnglishMathSuffix}${koreanMathSuffix}.`;
  }

  const maxCommonCount = Math.max(0, totalCount - maxCareerCount);

  return `통합 선발형 / 전체 ${totalCount || 0}과목 중 공통·일반선택 최대 ${maxCommonCount}과목, 진로·전문교과 최대 ${maxCareerCount}과목을 반영합니다${perSubjectSuffix}${koreanEnglishMathSuffix}${koreanMathSuffix}.`;
}

function getPercentWeight(value: string | null | undefined) {
  const parsed = parseNumber(value ?? "");
  if (parsed == null) return 1;
  return Math.max(0, parsed) / 100;
}

function compareRowsForSelection(a: TestScoreRow, b: TestScoreRow) {
  const gradeA = parseNumber(a.grade);
  const gradeB = parseNumber(b.grade);

  if (gradeA != null || gradeB != null) {
    if (gradeA == null) return 1;
    if (gradeB == null) return -1;
    if (gradeA !== gradeB) {
      return gradeA - gradeB;
    }
  }

  const achievementA = getAchievementPriority(a.achievement);
  const achievementB = getAchievementPriority(b.achievement);

  if (achievementA != null || achievementB != null) {
    if (achievementA == null) return 1;
    if (achievementB == null) return -1;
    if (achievementA !== achievementB) {
      return achievementA - achievementB;
    }
  }

  const rawScoreA = parseNumber(a.rawScore);
  const rawScoreB = parseNumber(b.rawScore);

  if (rawScoreA != null || rawScoreB != null) {
    if (rawScoreA == null) return 1;
    if (rawScoreB == null) return -1;
    if (rawScoreA !== rawScoreB) {
      return rawScoreB - rawScoreA;
    }
  }

  const creditsA = parseNumber(a.credits) ?? 0;
  const creditsB = parseNumber(b.credits) ?? 0;

  if (creditsA !== creditsB) {
    return creditsB - creditsA;
  }

  return [a.subjectGroup, a.subjectName, a.academicTerm]
    .join(" ")
    .localeCompare(
      [b.subjectGroup, b.subjectName, b.academicTerm].join(" "),
      "ko"
    );
}

function isKoreanHistoryRow(row: TestScoreRow) {
  const rowGroup = normalizeSubjectGroupLabel(row.subjectGroup);
  const subjectName = normalizeSubjectGroupLabel(row.subjectName);

  return rowGroup === "한국사" || subjectName.includes("한국사");
}

function isChineseClassicsRow(row: TestScoreRow) {
  const rowGroup = normalizeSubjectGroupLabel(row.subjectGroup);
  const subjectName = normalizeSubjectGroupLabel(row.subjectName);

  return rowGroup === "한문" || subjectName.includes("한문");
}

function isSocialRow(row: TestScoreRow) {
  const rowGroup = normalizeSubjectGroupLabel(row.subjectGroup);
  return rowGroup === "사회";
}

function isScienceRow(row: TestScoreRow) {
  const rowGroup = normalizeSubjectGroupLabel(row.subjectGroup);
  return rowGroup === "과학";
}

function isSocialScienceRow(row: TestScoreRow) {
  const rowGroup = normalizeSubjectGroupLabel(row.subjectGroup);
  return rowGroup === "사회/과학";
}

function isSecondForeignLanguageRow(row: TestScoreRow) {
  const rowGroup = normalizeSubjectGroupLabel(row.subjectGroup);
  const subjectName = normalizeSubjectGroupLabel(row.subjectName);

  if (isChineseClassicsRow(row)) {
    return false;
  }

  if (SECOND_FOREIGN_LANGUAGE_GROUPS.includes(rowGroup)) {
    return true;
  }

  if (SECOND_FOREIGN_LANGUAGE_AMBIGUOUS_GROUPS.includes(rowGroup)) {
    return SECOND_FOREIGN_LANGUAGE_KEYWORDS.some((keyword) =>
      subjectName.includes(keyword)
    );
  }

  return SECOND_FOREIGN_LANGUAGE_KEYWORDS.some((keyword) =>
    subjectName.includes(keyword)
  );
}

function isCareerSelectionRow(row: TestScoreRow) {
  return normalizeCompletionTypeLabel(row.completionType) === "진로선택";
}

function isSpecializedCourseRow(row: TestScoreRow) {
  const completionType = normalizeCompletionTypeLabel(row.completionType);
  const rowGroup = normalizeSubjectGroupLabel(row.subjectGroup);

  return (
    completionType === "전문교과" ||
    completionType === "전문" ||
    rowGroup === "전문교과" ||
    rowGroup === "전문"
  );
}

function isCareerOrSpecializedRow(row: TestScoreRow) {
  return isCareerSelectionRow(row) || isSpecializedCourseRow(row);
}

function isCommonCurriculumRow(row: TestScoreRow) {
  const completionType = normalizeCompletionTypeLabel(row.completionType);
  return (
    completionType === "공통" ||
    completionType === "공통과목" ||
    completionType === "공통교과" ||
    completionType === "보통교과공통" ||
    completionType.includes("공통")
  );
}

function isRegularElectiveSubjectRow(row: TestScoreRow) {
  const completionType = normalizeCompletionTypeLabel(row.completionType);
  return (
    completionType === "일반선택" ||
    completionType === "보통교과일반선택" ||
    completionType === "일반" ||
    completionType.includes("일반선택")
  );
}

function isKoreanEnglishMathSubjectLabel(value: string) {
  return value === "국어" || value === "영어" || value === "수학";
}

function isKoreanMathSubjectLabel(value: string) {
  return value === "국어" || value === "수학";
}

function shouldIncludeCommonPoolRow(
  row: TestScoreRow,
  includeCommonSubjects: boolean,
  includeRegularElectiveSubjects: boolean
) {
  if (isCareerOrSpecializedRow(row)) return true;
  if (isCommonCurriculumRow(row)) return includeCommonSubjects;
  if (isRegularElectiveSubjectRow(row)) return includeRegularElectiveSubjects;
  return includeCommonSubjects || includeRegularElectiveSubjects;
}

function shouldIncludeCareerPoolRow(
  row: TestScoreRow,
  includeCareerSelectionSubjects: boolean,
  includeSpecializedSubjects: boolean
) {
  if (isCareerSelectionRow(row)) {
    return includeCareerSelectionSubjects;
  }

  if (isSpecializedCourseRow(row)) {
    return includeSpecializedSubjects;
  }

  return false;
}
function matchesCommonSubjectGroup(
  row: TestScoreRow,
  subjectLabel: string,
  options?: {
    includeSecondForeignLanguageInEnglish?: boolean;
    includeKoreanHistoryInSocial?: boolean;
    includeKoreanHistoryInSocialScience?: boolean;
    socialScienceSelectionMode?: SocialScienceSelectionMode;
  }
) {
  const rowGroup = normalizeSubjectGroupLabel(row.subjectGroup);
  const target = normalizeSubjectGroupLabel(subjectLabel);

  if (!rowGroup) return false;

  if (target === "영어") {
    if (rowGroup === "영어") return true;
    return options?.includeSecondForeignLanguageInEnglish
      ? isSecondForeignLanguageRow(row)
      : false;
  }

  if (target === "사회") {
    if (isSocialRow(row)) return true;
    return options?.includeKoreanHistoryInSocial
      ? isKoreanHistoryRow(row)
      : false;
  }

  if (target === "과학") {
    return isScienceRow(row);
  }

  if (target === "한국사") {
    return isKoreanHistoryRow(row);
  }

  if (target === "사회/과학") {
    if (options?.socialScienceSelectionMode === "best_group") {
      return false;
    }

    if (isSocialRow(row) || isScienceRow(row) || isSocialScienceRow(row)) {
      return true;
    }

    return options?.includeKoreanHistoryInSocialScience
      ? isKoreanHistoryRow(row)
      : false;
  }

  if (target === "기타과목") {
    if (
      rowGroup === "국어" ||
      rowGroup === "수학" ||
      rowGroup === "영어" ||
      rowGroup === "사회" ||
      rowGroup === "과학" ||
      rowGroup === "사회/과학" ||
      isKoreanHistoryRow(row)
    ) {
      return false;
    }

    if (
      options?.includeSecondForeignLanguageInEnglish &&
      isSecondForeignLanguageRow(row)
    ) {
      return false;
    }

    return true;
  }

  return rowGroup === target;
}

function getMatchedCommonSubjectLabelForSelection(
  row: TestScoreRow,
  selectedSubjectLabels: string[],
  options?: {
    includeSecondForeignLanguageInEnglish?: boolean;
    includeKoreanHistoryInSocial?: boolean;
    includeKoreanHistoryInSocialScience?: boolean;
    socialScienceSelectionMode?: SocialScienceSelectionMode;
  }
) {
  for (const subjectLabel of commonSubjectProcessingOrder) {
    if (!selectedSubjectLabels.includes(subjectLabel)) continue;

    if (matchesCommonSubjectGroup(row, subjectLabel, options)) {
      return subjectLabel;
    }
  }

  return null;
}

function matchesCareerSubjectGroup(
  row: TestScoreRow,
  subjectLabel: CareerSubjectKey
) {
  if (!isCareerOrSpecializedRow(row)) {
    return false;
  }

  const rowGroup = normalizeSubjectGroupLabel(row.subjectGroup);
  const target = normalizeSubjectGroupLabel(subjectLabel);

  if (!rowGroup) return false;

  if (target === "국어") {
    return rowGroup === "국어";
  }

  if (target === "수학") {
    return rowGroup === "수학";
  }

  if (target === "영어") {
    return rowGroup === "영어";
  }

  if (target === "사회") {
    return isSocialRow(row) || isKoreanHistoryRow(row);
  }

  if (target === "과학") {
    return isScienceRow(row);
  }

  if (target === "기타과목") {
    return !(
      rowGroup === "국어" ||
      rowGroup === "수학" ||
      rowGroup === "영어" ||
      isSocialRow(row) ||
      isScienceRow(row) ||
      isKoreanHistoryRow(row)
    );
  }

  return false;
}

function getMatchedCareerSubjectLabelForSelection(
  row: TestScoreRow,
  selectedSubjectLabels: CareerSubjectKey[]
) {
  for (const subjectLabel of careerSubjectProcessingOrder) {
    if (!selectedSubjectLabels.includes(subjectLabel)) continue;

    if (matchesCareerSubjectGroup(row, subjectLabel)) {
      return subjectLabel;
    }
  }

  return null;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceFinalFormulaTokenAliases(
  expression: string,
  aliases: readonly string[],
  numericValue: number
) {
  const replacement = String(numericValue);
  const sortedAliases = [...aliases].sort((a, b) => b.length - a.length);

  let nextExpression = expression;

  for (const token of sortedAliases) {
    const escapedToken = escapeRegExp(token);
    nextExpression = nextExpression.replace(
      new RegExp(`\\{\\s*${escapedToken}\\s*\\}`, "g"),
      replacement
    );
  }

  for (const token of sortedAliases) {
    const escapedToken = escapeRegExp(token);
    nextExpression = nextExpression.replace(
      new RegExp(escapedToken, "g"),
      replacement
    );
  }

  return nextExpression;
}

function normalizeFinalFormulaExpression(
  formula: string,
  values: {
    commonScore: number;
    careerScore: number;
    attendanceScore: number;
    creditSum: number;
  }
) {
  const trimmedFormula = normalizeText(formula);

  if (!trimmedFormula) {
    return "";
  }

  let expression = trimmedFormula;

  expression = replaceFinalFormulaTokenAliases(
    expression,
    FINAL_FORMULA_TOKEN_ALIASES.commonScore,
    values.commonScore
  );

  expression = replaceFinalFormulaTokenAliases(
    expression,
    FINAL_FORMULA_TOKEN_ALIASES.careerScore,
    values.careerScore
  );

  expression = replaceFinalFormulaTokenAliases(
    expression,
    FINAL_FORMULA_TOKEN_ALIASES.attendanceScore,
    values.attendanceScore
  );

  expression = replaceFinalFormulaTokenAliases(
    expression,
    FINAL_FORMULA_TOKEN_ALIASES.creditSum,
    values.creditSum
  );

  expression = expression.replace(/\s+/g, "");

  if (!expression) {
    return "";
  }

  if (/[{}]/.test(expression)) {
    return null;
  }

  if (/[^0-9+\-*/().]/.test(expression)) {
    return null;
  }

  return expression;
}

function evaluateFinalFormula(
  formula: string,
  values: {
    commonScore: number;
    careerScore: number;
    attendanceScore: number;
    creditSum: number;
  }
) {
  const normalizedExpression = normalizeFinalFormulaExpression(formula, values);

  if (normalizedExpression === null) {
    return null;
  }

  if (!normalizedExpression) {
    return values.commonScore + values.careerScore + values.attendanceScore;
  }

  try {
    const result = Function(`"use strict"; return (${normalizedExpression});`)();

    if (!Number.isFinite(result)) {
      return null;
    }

    return Number(result);
  } catch {
    return null;
  }
}

function evaluateCommonCustomFormula(
  formula: string,
  values: {
    defaultCommonScore: number;
    scoreSum: number;
    subjectCount: number;
    unitSum: number;
    scoreUnitSum: number;
    weightedSubjectSum: number;
    weightedUnitSubjectSum: number;
  }
) {
  const trimmedFormula = normalizeText(formula);

  if (!trimmedFormula) {
    return null;
  }

  let expression = trimmedFormula;

  const replacementMap: Array<[string, number]> = [
    ["기본 공통과목 반영점수", values.defaultCommonScore],
    ["기본공통과목반영점수", values.defaultCommonScore],
    ["반영 과목별 등급 합", values.scoreSum],
    ["반영과목별등급합", values.scoreSum],
    ["반영 과목별 환산점수 합", values.scoreSum],
    ["반영과목별환산점수합", values.scoreSum],
    ["반영 과목별 점수 합", values.scoreSum],
    ["반영과목별점수합", values.scoreSum],
    ["반영 과목 수", values.subjectCount],
    ["반영과목수", values.subjectCount],
    ["반영 과목별 학점 합", values.unitSum],
    ["반영과목별학점합", values.unitSum],
    ["반영 과목별 이수단위 합", values.unitSum],
    ["반영과목별이수단위합", values.unitSum],
    ["이수학점 합", values.unitSum],
    ["이수학점합", values.unitSum],
    ["이수단위 합", values.unitSum],
    ["이수단위합", values.unitSum],
    ["반영 과목의 이수학점 합", values.unitSum],
    ["반영과목의이수학점합", values.unitSum],
    ["반영 과목의 이수단위 합", values.unitSum],
    ["반영과목의이수단위합", values.unitSum],
    ["반영 교과의 이수학점 합", values.unitSum],
    ["반영교과의이수학점합", values.unitSum],
    ["반영 교과의 이수단위 합", values.unitSum],
    ["반영교과의이수단위합", values.unitSum],
    ["반영 과목별 등급 × 학점 합", values.scoreUnitSum],
    ["반영과목별등급×학점합", values.scoreUnitSum],
    ["반영과목별등급x학점합", values.scoreUnitSum],
    ["반영 과목별 (등급 × 학점) 합", values.scoreUnitSum],
    ["반영과목별(등급×학점)합", values.scoreUnitSum],
    ["((반영 과목 등급 × 반영 과목 학점))합", values.scoreUnitSum],
    ["((반영과목등급×반영과목학점))합", values.scoreUnitSum],
    ["반영 과목별 환산점수 × 학점 합", values.scoreUnitSum],
    ["반영과목별환산점수×학점합", values.scoreUnitSum],
    ["반영과목별환산점수x학점합", values.scoreUnitSum],
    ["반영 과목별 (환산점수 × 학점) 합", values.scoreUnitSum],
    ["반영과목별(환산점수×학점)합", values.scoreUnitSum],
    ["((반영 과목 환산점수 × 반영 과목 학점))합", values.scoreUnitSum],
    ["((반영과목환산점수×반영과목학점))합", values.scoreUnitSum],
    ["반영 과목별 점수 × 반영 과목별 이수단위 합", values.scoreUnitSum],
    ["반영과목별점수×반영과목별이수단위합", values.scoreUnitSum],
    ["반영과목별점수x반영과목별이수단위합", values.scoreUnitSum],
    ["교과별 가중 평균등급 합계", values.weightedSubjectSum],
    ["교과별가중평균등급합계", values.weightedSubjectSum],
    ["교과별 평균등급 가중 합계", values.weightedSubjectSum],
    ["교과별평균등급가중합계", values.weightedSubjectSum],
    ["교과별 가중 평균 환산점수 합계", values.weightedSubjectSum],
    ["교과별가중평균환산점수합계", values.weightedSubjectSum],
    ["교과별 평균 환산점수 가중 합계", values.weightedSubjectSum],
    ["교과별평균환산점수가중합계", values.weightedSubjectSum],
    ["교과별 가중치 적용 합계 점수", values.weightedSubjectSum],
    ["교과별가중치적용합계점수", values.weightedSubjectSum],
    ["교과별 학점 가중 평균등급 합계", values.weightedUnitSubjectSum],
    ["교과별학점가중평균등급합계", values.weightedUnitSubjectSum],
    ["교과별 학점 가중 평균 환산점수 합계", values.weightedUnitSubjectSum],
    ["교과별학점가중평균환산점수합계", values.weightedUnitSubjectSum],
    ["교과별 이수단위 가중치 적용 합계 점수", values.weightedUnitSubjectSum],
    ["교과별이수단위가중치적용합계점수", values.weightedUnitSubjectSum],
  ];

  for (const [token, value] of replacementMap) {
    expression = expression.split(token).join(String(value));
  }

  expression = expression.replace(/\s+/g, "");

  if (!expression) {
    return null;
  }

  if (/[^0-9+\-*/().]/.test(expression)) {
    return null;
  }

  try {
    const result = Function(`"use strict"; return (${expression});`)();

    if (!Number.isFinite(result)) {
      return null;
    }

    return Number(result);
  } catch {
    return null;
  }
}

function getResolvedCommonBaseValue(
  row: TestScoreRow,
  gradeScoreMap: Record<number, string>,
  applyConvertedScore: boolean
) {
  const grade = parseNumber(row.grade);

  if (grade == null) {
    return null;
  }

  const normalizedGrade = clamp(grade, 1, 9);

  if (applyConvertedScore) {
    return getConvertedScoreFromGrade(normalizedGrade, gradeScoreMap);
  }

  return normalizedGrade;
}

type CareerAchievementResolutionOptions = {
  scoreMode: CareerAchievementScoreMode;
  autoGradeMode: CareerAchievementAutoGradeMode;
  ratioRows: AchievementRatioScoreRow[];
  gradeScoreMap: Record<number, string>;
};

function getRowAchievementRatio(
  row: TestScoreRow,
  level: "A" | "B" | "C"
) {
  if (level === "A") return parseNumber(row.achievementARatio);
  if (level === "B") return parseNumber(row.achievementBRatio);
  return parseNumber(row.achievementCRatio);
}

function resolveAutoCareerAchievementGradeForRow(
  row: TestScoreRow,
  ratioRows: AchievementRatioScoreRow[]
) {
  const achievement = row.achievement.trim().toUpperCase();

  if (achievement === "A") {
    return "1";
  }

  const aRatio = getRowAchievementRatio(row, "A");
  const bRatio = getRowAchievementRatio(row, "B");
  const cRatio = getRowAchievementRatio(row, "C");

  if (achievement === "B") {
    if (aRatio == null || bRatio == null) {
      return "";
    }

    return resolveGradeFromAchievementPercentile(
      aRatio + (aRatio + bRatio) / 100,
      ratioRows
    );
  }

  if (achievement === "C") {
    if (aRatio == null || bRatio == null || cRatio == null) {
      return "";
    }

    return resolveGradeFromAchievementPercentile(
      aRatio + bRatio + (aRatio + bRatio + cRatio) / 100,
      ratioRows
    );
  }

  return "";
}

function getCareerAchievementScore(
  row: TestScoreRow,
  careerAchievementScores: Record<string, string>,
  options: CareerAchievementResolutionOptions
) {
  const achievementKey = row.achievement.trim().toUpperCase();

  if (options.scoreMode === "ratio_grade") {
    const gradeInput =
      options.autoGradeMode === "fixed_ratio_percentile_auto"
        ? resolveAutoCareerAchievementGradeForRow(row, options.ratioRows)
        : String(careerAchievementScores[achievementKey] ?? "");

    const convertedScore = resolveAchievementRatioConvertedScore(
      gradeInput,
      options.ratioRows,
      options.gradeScoreMap
    );

    if (convertedScore != null) {
      return convertedScore;
    }

    if (
      options.autoGradeMode === "fixed_ratio_percentile_auto" &&
      ["A", "B", "C"].includes(achievementKey)
    ) {
      return null;
    }
  } else {
    const manualScore = parseNumber(careerAchievementScores[achievementKey]);

    if (manualScore != null) {
      return manualScore;
    }
  }

  const ratio = getAchievementRatio(row.achievement);
  if (ratio == null) {
    return null;
  }

  return ratio * 100;
}

function getResolvedSubjectBaseValue(
  row: TestScoreRow,
  gradeScoreMap: Record<number, string>,
  applyConvertedScore: boolean,
  careerAchievementScores: Record<string, string>,
  careerAchievementOptions: CareerAchievementResolutionOptions
) {
  if (isCareerOrSpecializedRow(row)) {
    return getCareerAchievementScore(
      row,
      careerAchievementScores,
      careerAchievementOptions
    );
  }

  return getResolvedCommonBaseValue(row, gradeScoreMap, applyConvertedScore);
}

function getCreditWeight(row: TestScoreRow) {
  const credit = parseNumber(row.credits);

  if (credit == null) {
    return null;
  }

  const safeCredit = Math.max(credit, 0);
  return safeCredit > 0 ? safeCredit : null;
}

function calculateSubjectAverageForRows(
  rows: TestScoreRow[],
  gradeScoreMap: Record<number, string>,
  applyConvertedScore: boolean,
  applyUnitWeight: boolean,
  careerAchievementScores: Record<string, string>,
  careerAchievementOptions: CareerAchievementResolutionOptions
) {
  let numerator = 0;
  let denominator = 0;

  for (const row of rows) {
    const baseValue = getResolvedSubjectBaseValue(
      row,
      gradeScoreMap,
      applyConvertedScore,
      careerAchievementScores,
      careerAchievementOptions
    );

    if (baseValue == null) continue;

    if (applyUnitWeight) {
      const creditWeight = getCreditWeight(row);
      if (creditWeight == null) continue;

      numerator += baseValue * creditWeight;
      denominator += creditWeight;
      continue;
    }

    numerator += baseValue;
    denominator += 1;
  }

  if (denominator === 0) {
    return null;
  }

  return numerator / denominator;
}

function normalizeScoreTableBinding(
  binding: Partial<ScoreTableBindingPayload> | null | undefined
): ScoreTableBindingPayload {
  return {
    applyMode:
      binding?.applyMode === "INTEGRATED_AVERAGE_TO_BASE_SCORE"
        ? "INTEGRATED_AVERAGE_TO_BASE_SCORE"
        : "NONE",
    sourceMetric:
      binding?.sourceMetric === "COMMON_SCORE"
        ? "COMMON_SCORE"
        : "INTEGRATED_AVERAGE_SCORE",
    baseColumn:
      binding?.baseColumn === "SCORE_700" ||
      binding?.baseColumn === "SCORE_400" ||
      binding?.baseColumn === "SCORE_200" ||
      binding?.baseColumn === "SCORE_150"
        ? binding.baseColumn
        : "SCORE_1000",
  };
}

function normalizeScoreTableRows(
  rows: Array<Partial<ScoreTableRowPayload>> | null | undefined
): ScoreTableRowPayload[] {
  if (!Array.isArray(rows)) {
    return [];
  }

  return rows
    .map((row) => {
      const minScore = parseNumber(String(row.minScore ?? ""));
      const maxScore = parseNumber(String(row.maxScore ?? ""));
      const finalGrade = parseNumber(String(row.finalGrade ?? ""));
      const score1000 = parseNumber(String(row.score1000 ?? ""));
      const score700 = parseNumber(String(row.score700 ?? ""));
      const score400 = parseNumber(String(row.score400 ?? ""));
      const score200 = parseNumber(String(row.score200 ?? ""));
      const score150 = parseNumber(String(row.score150 ?? ""));
      const sortOrder = parseNumber(String(row.sortOrder ?? ""));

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

function getScoreTableBaseColumnValue(
  row: ScoreTableRowPayload,
  baseColumn: ScoreTableBaseColumn
) {
  switch (baseColumn) {
    case "SCORE_700":
      return row.score700;
    case "SCORE_400":
      return row.score400;
    case "SCORE_200":
      return row.score200;
    case "SCORE_150":
      return row.score150;
    case "SCORE_1000":
    default:
      return row.score1000;
  }
}

function resolveScoreTableMappedResult(options: {
  subjectCalculationMode: SubjectCalculationMode;
  integratedAverageScore: number | null;
  commonScore: number;
  scoreTableBinding: ScoreTableBindingPayload;
  scoreTableRows: ScoreTableRowPayload[];
}) {
  if (options.scoreTableBinding.applyMode !== "INTEGRATED_AVERAGE_TO_BASE_SCORE") {
    return null;
  }

  const sourceScore =
    options.subjectCalculationMode === "integrated"
      ? options.scoreTableBinding.sourceMetric === "INTEGRATED_AVERAGE_SCORE"
        ? options.integratedAverageScore
        : null
      : options.scoreTableBinding.sourceMetric === "COMMON_SCORE"
      ? options.commonScore
      : null;

  if (sourceScore == null) {
    return null;
  }

  const matchedRow = options.scoreTableRows.find(
    (row) => sourceScore >= row.minScore && sourceScore <= row.maxScore
  );

  if (!matchedRow) {
    return null;
  }

  return {
    sourceMetric: options.scoreTableBinding.sourceMetric,
    sourceScore,
    finalGrade: matchedRow.finalGrade,
    finalScore: getScoreTableBaseColumnValue(
      matchedRow,
      options.scoreTableBinding.baseColumn
    ),
  };
}

function resolveEffectiveCareerSocialScienceSelectionMode(options: {
  subjectCalculationMode: SubjectCalculationMode;
  socialScienceSelectionMode: SocialScienceSelectionMode;
  careerSocialScienceSelectionMode: CareerSocialScienceSelectionMode;
}): CareerSocialScienceSelectionMode {
  if (
    options.subjectCalculationMode === "integrated" &&
    options.socialScienceSelectionMode === "best_group"
  ) {
    return "best_group";
  }

  return options.careerSocialScienceSelectionMode;
}

function resolveCareerRowsByBestGroup(
  grouped: Record<CareerSubjectKey, TestScoreRow[]>,
  options: {
    selectedCareerSubjectLabels: CareerSubjectKey[];
    gradeScoreMap: Record<number, string>;
    applyConvertedScore: boolean;
    applyUnitWeight: boolean;
    careerAchievementScores: Record<string, string>;
    careerAchievementOptions: CareerAchievementResolutionOptions;
  }
) {
  const next = createRowMap(careerSubjectKeys);

  for (const key of careerSubjectKeys) {
    next[key] = [...(grouped[key] ?? [])];
  }

  const hasSocialSelected = options.selectedCareerSubjectLabels.includes("사회");
  const hasScienceSelected = options.selectedCareerSubjectLabels.includes("과학");

  if (!hasSocialSelected || !hasScienceSelected) {
    return next;
  }

  const socialAverage = calculateSubjectAverageForRows(
    next["사회"],
    options.gradeScoreMap,
    options.applyConvertedScore,
    options.applyUnitWeight,
    options.careerAchievementScores,
    options.careerAchievementOptions
  );

  const scienceAverage = calculateSubjectAverageForRows(
    next["과학"],
    options.gradeScoreMap,
    options.applyConvertedScore,
    options.applyUnitWeight,
    options.careerAchievementScores,
    options.careerAchievementOptions
  );

  if (socialAverage == null && scienceAverage == null) {
    return next;
  }

  if (socialAverage == null) {
    next["사회"] = [];
    return next;
  }

  if (scienceAverage == null) {
    next["과학"] = [];
    return next;
  }

  if (socialAverage >= scienceAverage) {
    next["과학"] = [];
  } else {
    next["사회"] = [];
  }

  return next;
}

function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-100 px-4 py-5 md:px-6">
      <div className="mx-auto max-w-[1600px] space-y-5">{children}</div>
    </div>
  );
}

function SectionCard({
  title,
  description,
  right,
  children,
}: {
  title: string;
  description?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-[18px] font-semibold tracking-tight text-slate-900">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          ) : null}
        </div>
        {right ? <div>{right}</div> : null}
      </div>
      <div className="px-6 py-5">{children}</div>
    </section>
  );
}

function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-[52px] items-center rounded-full transition ${
        checked ? "bg-slate-900" : "bg-slate-300"
      } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
          checked ? "translate-x-7" : "translate-x-1"
        }`}
      />
    </button>
  );
}

function ActionChip({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: "slate" | "blue" | "emerald" | "amber" | "rose";
}) {
  const toneClass =
    tone === "blue"
      ? "border-blue-200 bg-blue-50 text-blue-700"
      : tone === "emerald"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : tone === "amber"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : tone === "rose"
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${toneClass}`}
    >
      {children}
    </span>
  );
}

function TextField({
  value,
  onChange,
  placeholder,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className={`h-11 w-full rounded-full border bg-white px-4 text-sm outline-none transition placeholder:text-slate-400 focus:ring-2 ${
        disabled
          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
          : "border-slate-200 text-slate-700 focus:border-slate-400 focus:ring-slate-200"
      }`}
    />
  );
}

function NumberField({
  value,
  onChange,
  placeholder,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      inputMode="decimal"
      placeholder={placeholder}
      disabled={disabled}
      className={`h-11 w-full rounded-full border bg-white px-4 text-sm outline-none transition placeholder:text-slate-400 focus:ring-2 ${
        disabled
          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
          : "border-slate-200 text-slate-700 focus:border-slate-400 focus:ring-slate-200"
      }`}
    />
  );
}

function SelectField({
  value,
  onChange,
  placeholder,
  options,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: string[];
  disabled?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      className={`h-11 w-full rounded-full border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 ${
        disabled ? "cursor-not-allowed text-slate-400" : "text-slate-700"
      }`}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

function SubjectHeader({
  label,
  subTag,
}: {
  label: string;
  subTag?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {subTag ? (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
          {subTag}
        </span>
      ) : null}
    </div>
  );
}

function FieldLabel({
  label,
  required = false,
}: {
  label: string;
  required?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {required ? (
        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
          필수
        </span>
      ) : (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
          선택
        </span>
      )}
    </div>
  );
}

function UniversityConversionPageContent() {
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState("");

  const [targetValues, setTargetValues] = useState<TargetValues>(
    initialTargetValues
  );

  const [admissionTargetCatalogRows, setAdmissionTargetCatalogRows] = useState<
    AdmissionTargetCatalogRow[]
  >([]);
  const [loadingAdmissionTargets, setLoadingAdmissionTargets] = useState(true);
  const [admissionTargetMessage, setAdmissionTargetMessage] = useState("");

  const [subjectCalculationMode, setSubjectCalculationMode] =
    useState<SubjectCalculationMode>(DEFAULT_SUBJECT_CALCULATION_MODE);
  const [integratedSelectionMode, setIntegratedSelectionMode] =
    useState<IntegratedSelectionMode>(DEFAULT_INTEGRATED_SELECTION_MODE);
  const [integratedTotalReflectionCount, setIntegratedTotalReflectionCount] =
    useState(DEFAULT_INTEGRATED_TOTAL_REFLECTION_COUNT);
  const [
    integratedMaxCareerReflectionCount,
    setIntegratedMaxCareerReflectionCount,
  ] = useState(DEFAULT_INTEGRATED_MAX_CAREER_REFLECTION_COUNT);
  const [
    integratedMaxPerSubjectReflectionCount,
    setIntegratedMaxPerSubjectReflectionCount,
  ] = useState(DEFAULT_INTEGRATED_MAX_PER_SUBJECT_REFLECTION_COUNT);
  const [
    integratedKoreanEnglishMathReflectionCount,
    setIntegratedKoreanEnglishMathReflectionCount,
  ] = useState(DEFAULT_INTEGRATED_KOREAN_ENGLISH_MATH_REFLECTION_COUNT);
  const [
    integratedKoreanMathReflectionCount,
    setIntegratedKoreanMathReflectionCount,
  ] = useState(DEFAULT_INTEGRATED_KOREAN_MATH_REFLECTION_COUNT);

  const [commonSubjectSelections, setCommonSubjectSelections] =
    useState<CommonSubjectSelections>(initialCommonSubjectSelections);
  const [commonUseAllSubjects, setCommonUseAllSubjects] =
    useState<CommonUseAllSubjects>(initialCommonUseAllSubjects);
  const [commonReflectionCounts, setCommonReflectionCounts] =
    useState<CommonReflectionCounts>(initialCommonReflectionCounts);
  const [commonWeights, setCommonWeights] =
    useState<CommonWeights>(initialCommonWeights);
  const [commonWeightMode, setCommonWeightMode] =
    useState<CommonWeightMode>(DEFAULT_COMMON_WEIGHT_MODE);
  const [commonRankWeights, setCommonRankWeights] =
    useState<CommonRankWeights>(initialCommonRankWeights);
  const [commonSelectionMode, setCommonSelectionMode] =
    useState<CommonSelectionMode>(DEFAULT_COMMON_SELECTION_MODE);
  const [commonTopReflectionCount, setCommonTopReflectionCount] = useState(
    DEFAULT_COMMON_TOP_REFLECTION_COUNT
  );
  const [commonMaxPerSubjectReflectionCount, setCommonMaxPerSubjectReflectionCount] =
    useState(DEFAULT_COMMON_MAX_PER_SUBJECT_REFLECTION_COUNT);

  const [gradeScoreMap, setGradeScoreMap] =
    useState<Record<number, string>>(initialGradeScoreMap);

  const [careerSubjectSelections, setCareerSubjectSelections] =
    useState<CareerSubjectSelections>(initialCareerSubjectSelections);
  const [careerUseAllSubjects, setCareerUseAllSubjects] =
    useState<CareerUseAllSubjects>(initialCareerUseAllSubjects);
  const [careerReflectionCounts, setCareerReflectionCounts] =
    useState<CareerReflectionCounts>(initialCareerReflectionCounts);
  const [careerSelectionMode, setCareerSelectionMode] =
    useState<CareerSelectionMode>(DEFAULT_CAREER_SELECTION_MODE);
  const [careerTopReflectionCount, setCareerTopReflectionCount] = useState(
    DEFAULT_CAREER_TOP_REFLECTION_COUNT
  );

  const [careerAchievementScores, setCareerAchievementScores] = useState<
    Record<string, string>
  >(initialCareerAchievementScores);
  const [careerAchievementFormulaName, setCareerAchievementFormulaName] =
    useState(INITIAL_CAREER_ACHIEVEMENT_FORMULA_NAME);
  const [careerAchievementFormulaBody, setCareerAchievementFormulaBody] =
    useState("");
  const [careerAchievementScoreMode, setCareerAchievementScoreMode] =
    useState<CareerAchievementScoreMode>("direct_score");
  const [careerAchievementAutoGradeMode, setCareerAchievementAutoGradeMode] =
    useState<CareerAchievementAutoGradeMode>(
      DEFAULT_CAREER_ACHIEVEMENT_AUTO_GRADE_MODE
    );
  const [careerAchievementAutoGradeRatios, setCareerAchievementAutoGradeRatios] =
    useState<CareerAchievementAutoGradeRatios>(
      initialCareerAchievementAutoGradeRatios
    );
  const [achievementRatioScoreRows, setAchievementRatioScoreRows] = useState<
    AchievementRatioScoreRow[]
  >(normalizeAchievementRatioScoreRows(undefined, initialGradeScoreMap));

  const [attendanceRows, setAttendanceRows] =
    useState<AttendanceRow[]>(defaultAttendanceRows);

  const [formulaName, setFormulaName] = useState(INITIAL_FORMULA_NAME);
  const [formulaBody, setFormulaBody] = useState(
    getDefaultFormulaBody(DEFAULT_SUBJECT_CALCULATION_MODE)
  );
  const [formulaMemo, setFormulaMemo] = useState("");

  const [applyCustomCommonFormula, setApplyCustomCommonFormula] =
    useState(false);
  const [commonCustomFormulaBody, setCommonCustomFormulaBody] = useState("");

  const [socialScienceSelectionMode, setSocialScienceSelectionMode] =
    useState<SocialScienceSelectionMode>("combined_subjects");
  const [
    careerSocialScienceSelectionMode,
    setCareerSocialScienceSelectionMode,
  ] = useState<CareerSocialScienceSelectionMode>("separate");

  const [
    includeSecondForeignLanguageInEnglish,
    setIncludeSecondForeignLanguageInEnglish,
  ] = useState(false);
  const [includeKoreanHistoryInSocial, setIncludeKoreanHistoryInSocial] =
    useState(false);
  const [
    includeKoreanHistoryInSocialScience,
    setIncludeKoreanHistoryInSocialScience,
  ] = useState(false);
  const [
    includeKoreanHistoryInSocialWhenBestGroup,
    setIncludeKoreanHistoryInSocialWhenBestGroup,
  ] = useState(false);

  const [applyUnitWeight, setApplyUnitWeight] = useState(true);
  const [applyCommonWeight, setApplyCommonWeight] = useState(false);
  const [applyConvertedScore, setApplyConvertedScore] = useState(true);
  const [includeCommonGeneralSubjects, setIncludeCommonGeneralSubjects] =
    useState(true);
  const [includeCommonSubjects, setIncludeCommonSubjects] = useState(true);
  const [includeRegularElectiveSubjects, setIncludeRegularElectiveSubjects] =
    useState(true);
  const [includeCareerSelectionSubjects, setIncludeCareerSelectionSubjects] =
    useState(true);
  const [includeSpecializedSubjects, setIncludeSpecializedSubjects] =
    useState(true);
  const [includeAttendance, setIncludeAttendance] = useState(false);
  const [careerMissingSubjectScoreAsZero, setCareerMissingSubjectScoreAsZero] =
    useState(false);

  const [loadingTestScore, setLoadingTestScore] = useState(true);
  const [testScoreMessage, setTestScoreMessage] = useState("");
  const [testSetId, setTestSetId] = useState<string | null>(null);
  const [testSetName, setTestSetName] = useState("");
  const [testRows, setTestRows] = useState<TestScoreRow[]>([]);
  const [testAttendance, setTestAttendance] =
    useState<TestScoreAttendance>(null);
  const [scoreTableBinding, setScoreTableBinding] =
    useState<ScoreTableBindingPayload>(DEFAULT_SCORE_TABLE_BINDING);
  const [scoreTableRows, setScoreTableRows] = useState<ScoreTableRowPayload[]>([]);

  const [loadingRuleDetail, setLoadingRuleDetail] = useState(false);
  const [ruleDetailMessage, setRuleDetailMessage] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [isApplyingActiveRules, setIsApplyingActiveRules] = useState(false);
  const [savingAction, setSavingAction] = useState<SaveAction | null>(null);
  const [saveMessage, setSaveMessage] = useState<SaveMessageState>(null);
  const [ruleDetailReloadToken, setRuleDetailReloadToken] = useState(0);
  const [syncingActivatedRuleId, setSyncingActivatedRuleId] = useState<string | null>(null);
  const [ruleDetailCalculatedSummary, setRuleDetailCalculatedSummary] =
    useState<CalculatedSummarySnapshot | null>(null);

  useEffect(() => {
    let mounted = true;

    async function loadAdmissionTargetOptions() {
      setLoadingAdmissionTargets(true);
      setAdmissionTargetMessage("");

      try {
        const response = await fetch(
          "/api/admin/university-conversion/admission-result-options",
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const json =
          (await response.json()) as AdmissionTargetOptionsApiResponse;

        if (!response.ok || !json.success) {
          throw new Error(
            json.message || "대학 / 전형 대상 옵션을 불러오지 못했습니다."
          );
        }

        if (!mounted) return;

        const normalizedRows = dedupeAdmissionTargetRows(
          (json.rows ?? [])
            .map((row) => normalizeAdmissionTargetRow(row))
            .filter((row): row is AdmissionTargetCatalogRow => row !== null)
        );

        setAdmissionTargetCatalogRows(normalizedRows);
      } catch (error) {
        if (!mounted) return;

        setAdmissionTargetMessage(
          error instanceof Error
            ? error.message
            : "대학 / 전형 대상 옵션을 불러오지 못했습니다."
        );
      } finally {
        if (!mounted) return;
        setLoadingAdmissionTargets(false);
      }
    }

    loadAdmissionTargetOptions();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    async function loadTestScore() {
      setLoadingTestScore(true);
      setTestScoreMessage("");

      try {
        const response = await fetch(
          "/api/admin/university-conversion/test-score",
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const json = (await response.json()) as TestScoreApiResponse;

        if (!response.ok || !json.success) {
          throw new Error(getFriendlyTestScoreErrorMessage(response.status, json));
        }

        if (!mounted) return;

        const normalizedRows = (json.rows ?? []).map((row) => ({
          ...row,
          achievementARatio: row.achievementARatio ?? "",
          achievementBRatio: row.achievementBRatio ?? "",
          achievementCRatio: row.achievementCRatio ?? "",
        }));

        setTestSetId(json.testSetId ?? null);
        setTestSetName(json.testSetName ?? "");
        setTestRows(normalizedRows);
        setTestAttendance(json.attendance ?? null);

        const hasSavedTestSet =
          Boolean(json.testSetId) ||
          Boolean((json.testSetName ?? "").trim()) ||
          normalizedRows.some((row) =>
            [
              row.academicTerm,
              row.subjectGroup,
              row.completionType,
              row.subjectName,
              row.credits,
              row.rawScore,
              row.averageScore,
              row.standardDeviation,
              row.achievement,
              row.grade,
              row.achievementARatio,
              row.achievementBRatio,
              row.achievementCRatio,
            ].some((value) => value?.trim())
          );

        if (!hasSavedTestSet) {
          setTestScoreMessage(
            "로그인은 되어 있지만 저장된 테스트셋이 없습니다. test-score 페이지에서 저장 후 다시 확인해 주세요."
          );
        }
      } catch (error) {
        if (!mounted) return;

        setTestScoreMessage(
          error instanceof Error
            ? error.message
            : "테스트 성적 데이터를 불러오지 못했습니다."
        );
      } finally {
        if (!mounted) return;
        setLoadingTestScore(false);
      }
    }

    loadTestScore();

    return () => {
      mounted = false;
    };
  }, []);
  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const nextIsEditMode = params.get("mode") === "edit";
    const nextRuleId = params.get("ruleId") ?? "";

    setIsEditMode(nextIsEditMode);
    setEditingRuleId(nextRuleId);

    if (!nextIsEditMode) {
      setRuleDetailCalculatedSummary(null);
      return;
    }

    setTargetValues({
      region: params.get("region") ?? "",
      university: params.get("university") ?? "",
      admissionType: params.get("admissionType") ?? "",
      admissionName: params.get("admissionName") ?? "",
      track: params.get("track") ?? "",
      collegeName: params.get("collegeName") ?? "",
      recruitmentUnit: params.get("recruitmentUnit") ?? "",
    });
  }, []);
  useEffect(() => {
    if (!isEditMode || !editingRuleId) return;

    let mounted = true;

    async function loadRuleDetail() {
      setLoadingRuleDetail(true);
      setRuleDetailMessage("");
      setRuleDetailCalculatedSummary(null);

      try {
        const response = await fetch(
          `/api/admin/university-conversion?ruleId=${encodeURIComponent(
            editingRuleId
          )}`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const json = (await response.json()) as RuleDetailApiResponse;

        if (!response.ok || !json.success || !json.data) {
          throw new Error(
            json.message || "수정 대상 환산규칙을 불러오지 못했습니다."
          );
        }

        if (!mounted) return;

        const data = json.data;

        const nextCommonReflectionCounts = mergeStringMap(
          emptyCommonReflectionCounts,
          data.commonReflectionCounts
        );

        const nextCommonWeights = mergeStringMap(
          emptyCommonWeights,
          data.commonWeights
        );

        const fallbackSelections = createBooleanMap(commonSubjectKeys, false);

        for (const subjectLabel of commonSubjectKeys) {
          const hasReflectionCount = Object.prototype.hasOwnProperty.call(
            data.commonReflectionCounts ?? {},
            subjectLabel
          );
          const hasWeight = Object.prototype.hasOwnProperty.call(
            data.commonWeights ?? {},
            subjectLabel
          );

          fallbackSelections[subjectLabel] = hasReflectionCount || hasWeight;
        }

        const nextCommonSubjectSelections = data.commonSubjectSelections
          ? mergeBooleanMap(
              createBooleanMap(commonSubjectKeys, false),
              data.commonSubjectSelections
            )
          : fallbackSelections;

        const nextCommonUseAllSubjects = mergeBooleanMap(
          createBooleanMap(commonSubjectKeys, false),
          data.commonUseAllSubjects
        );

        for (const subjectLabel of commonSubjectKeys) {
          if (nextCommonUseAllSubjects[subjectLabel]) {
            nextCommonReflectionCounts[subjectLabel] = "";
          }
        }

        const nextMode =
          data.subjectCalculationMode ??
          (data.useMixedSelectionMode ? "integrated" : "separate_weighted");

        const nextIntegratedSelectionMode =
          data.integratedSelectionMode ?? DEFAULT_INTEGRATED_SELECTION_MODE;

        const hasNewCareerSelections =
          data.careerSubjectSelections &&
          careerSubjectKeys.some((key) =>
            Object.prototype.hasOwnProperty.call(
              data.careerSubjectSelections,
              key
            )
          );

        const legacyCareerEnabled =
          data.careerGroupSettings?.enabled ??
          (data.careerSubjectSelections as Record<string, boolean> | undefined)
            ?.전체 ??
          data.switches?.includeCareerSubjects ??
          false;

        const legacyCareerUseAll =
          data.careerGroupSettings?.useAllSubjects ??
          (data.careerUseAllSubjects as Record<string, boolean> | undefined)
            ?.전체 ??
          false;

        const legacyCareerReflectionCount =
          data.careerGroupSettings?.reflectionCount ??
          (data.careerReflectionCounts as Record<string, string> | undefined)
            ?.전체 ??
          data.mixedMaxCareerSpecializedCount ??
          "1";

        const nextCareerSubjectSelections = hasNewCareerSelections
          ? mergeBooleanMap(
              initialCareerSubjectSelections,
              data.careerSubjectSelections as Partial<CareerSubjectSelections>
            )
          : createBooleanMap(careerSubjectKeys, legacyCareerEnabled);

        const nextCareerUseAllSubjects = hasNewCareerSelections
          ? mergeBooleanMap(
              initialCareerUseAllSubjects,
              data.careerUseAllSubjects as Partial<CareerUseAllSubjects>
            )
          : createBooleanMap(
              careerSubjectKeys,
              nextMode === "separate_weighted" ? legacyCareerUseAll : false
            );

        const nextCareerReflectionCounts = hasNewCareerSelections
          ? mergeStringMap(
              initialCareerReflectionCounts,
              data.careerReflectionCounts as Partial<CareerReflectionCounts>
            )
          : createStringMap(careerSubjectKeys, legacyCareerReflectionCount);

        if (nextMode === "integrated") {
          for (const subjectKey of careerSubjectKeys) {
            nextCareerUseAllSubjects[subjectKey] = false;
          }
        } else {
          for (const subjectKey of careerSubjectKeys) {
            if (nextCareerUseAllSubjects[subjectKey]) {
              nextCareerReflectionCounts[subjectKey] = "";
            }
          }
        }

        setTargetValues(data.targetValues);
        setSubjectCalculationMode(nextMode);
        setIntegratedSelectionMode(nextIntegratedSelectionMode);
        setIntegratedTotalReflectionCount(
          data.integratedTotalReflectionCount ??
            data.mixedTotalReflectionCount ??
            DEFAULT_INTEGRATED_TOTAL_REFLECTION_COUNT
        );
        setIntegratedMaxCareerReflectionCount(
          data.integratedMaxCareerReflectionCount ??
            data.mixedMaxCareerSpecializedCount ??
            DEFAULT_INTEGRATED_MAX_CAREER_REFLECTION_COUNT
        );
        setIntegratedMaxPerSubjectReflectionCount(
          data.integratedMaxPerSubjectReflectionCount ??
            DEFAULT_INTEGRATED_MAX_PER_SUBJECT_REFLECTION_COUNT
        );
        setIntegratedKoreanEnglishMathReflectionCount(
          data.integratedKoreanEnglishMathReflectionCount ??
            DEFAULT_INTEGRATED_KOREAN_ENGLISH_MATH_REFLECTION_COUNT
        );
        setIntegratedKoreanMathReflectionCount(
          data.integratedKoreanMathReflectionCount ??
            DEFAULT_INTEGRATED_KOREAN_MATH_REFLECTION_COUNT
        );

        setCommonSubjectSelections(nextCommonSubjectSelections);
        setCommonUseAllSubjects(nextCommonUseAllSubjects);
        setCommonReflectionCounts(nextCommonReflectionCounts);
        setCommonWeights(nextCommonWeights);
        setCommonWeightMode(
          isCommonWeightMode(data.commonWeightMode)
            ? data.commonWeightMode
            : DEFAULT_COMMON_WEIGHT_MODE
        );
        setCommonRankWeights(
          normalizeCommonRankWeights(data.commonRankWeights)
        );
        setCommonSelectionMode(
          data.commonSelectionMode === "top_n_across_selected_subjects" ||
            (data.commonSelectionMode !== "per_subject_count" &&
              getReflectionCount(data.commonTopReflectionCount ?? "") > 0) ||
            (data.commonSelectionMode === "per_subject_count" &&
              !Object.values(data.commonReflectionCounts ?? {}).some(
                (value) => getReflectionCount(value ?? "") > 0
              ) &&
              getReflectionCount(data.commonTopReflectionCount ?? "") > 0)
            ? "top_n_across_selected_subjects"
            : DEFAULT_COMMON_SELECTION_MODE
        );
        setCommonTopReflectionCount(
          data.commonTopReflectionCount ?? DEFAULT_COMMON_TOP_REFLECTION_COUNT
        );
        setCommonMaxPerSubjectReflectionCount(
          data.commonMaxPerSubjectReflectionCount ??
            DEFAULT_COMMON_MAX_PER_SUBJECT_REFLECTION_COUNT
        );

        setGradeScoreMap((prev) => {
          const next = { ...prev };

          Object.entries(data.gradeScoreMap ?? {}).forEach(([grade, score]) => {
            next[Number(grade)] = score;
          });

          return next;
        });

        setCareerSubjectSelections(nextCareerSubjectSelections);
        setCareerUseAllSubjects(nextCareerUseAllSubjects);
        setCareerReflectionCounts(nextCareerReflectionCounts);
        setCareerSelectionMode(
          data.careerSelectionMode ?? DEFAULT_CAREER_SELECTION_MODE
        );
        setCareerTopReflectionCount(
          data.careerTopReflectionCount ?? DEFAULT_CAREER_TOP_REFLECTION_COUNT
        );

        setCareerAchievementScores((prev) => ({
          ...prev,
          ...data.careerAchievementScores,
        }));

        setCareerAchievementFormulaName(data.careerAchievementFormulaName ?? "");
        setCareerAchievementFormulaBody(data.careerAchievementFormulaBody ?? "");
        setCareerAchievementScoreMode(
          data.careerAchievementScoreMode ?? "direct_score"
        );
        setCareerAchievementAutoGradeMode(
          data.careerAchievementAutoGradeMode ??
            DEFAULT_CAREER_ACHIEVEMENT_AUTO_GRADE_MODE
        );
        setCareerAchievementAutoGradeRatios(
          normalizeCareerAchievementAutoGradeRatios(
            data.careerAchievementAutoGradeRatios
          )
        );
        setAchievementRatioScoreRows(
          normalizeAchievementRatioScoreRows(
            data.achievementRatioScoreRows,
            Object.fromEntries(
              Object.entries(data.gradeScoreMap ?? {}).map(([grade, score]) => [
                Number(grade),
                score,
              ])
            ) as Record<number, string>
          )
        );

        setAttendanceRows(
          Array.isArray(data.attendanceRows) && data.attendanceRows.length > 0
            ? data.attendanceRows
            : defaultAttendanceRows.map((row) => ({ ...row }))
        );

        setFormulaName(data.formulaName ?? "");
        setFormulaBody(data.formulaBody ?? getDefaultFormulaBody(nextMode));
        setFormulaMemo(data.formulaMemo ?? "");
        setApplyCustomCommonFormula(!!data.applyCustomCommonFormula);
        setCommonCustomFormulaBody(data.commonCustomFormulaBody ?? "");
        setScoreTableBinding(normalizeScoreTableBinding(data.scoreTableBinding));
        setScoreTableRows(normalizeScoreTableRows(data.scoreTableRows));
        setRuleDetailCalculatedSummary(
          normalizeCalculatedSummarySnapshot(data.calculatedSummary)
        );

        setSocialScienceSelectionMode(
          data.socialScienceSelectionMode ?? "combined_subjects"
        );
        setCareerSocialScienceSelectionMode(
          data.careerSocialScienceSelectionMode ?? "separate"
        );
        setIncludeSecondForeignLanguageInEnglish(
          !!data.includeSecondForeignLanguageInEnglish
        );
        setIncludeKoreanHistoryInSocial(!!data.includeKoreanHistoryInSocial);
        setIncludeKoreanHistoryInSocialScience(
          !!data.includeKoreanHistoryInSocialScience
        );
        setIncludeKoreanHistoryInSocialWhenBestGroup(
          !!data.includeKoreanHistoryInSocialWhenBestGroup
        );

        setApplyUnitWeight(data.switches.applyUnitWeight);
        setApplyCommonWeight(data.switches.applyCommonWeight);
        setApplyConvertedScore(data.switches.applyConvertedScore);
        setIncludeCommonGeneralSubjects(
          data.switches.includeCommonGeneralSubjects ?? true
        );
        setIncludeCommonSubjects(data.switches.includeCommonSubjects ?? true);
        setIncludeRegularElectiveSubjects(
          data.switches.includeRegularElectiveSubjects ?? true
        );
        setIncludeCareerSelectionSubjects(
          data.switches.includeCareerSelectionSubjects ?? true
        );
        setIncludeSpecializedSubjects(
          data.switches.includeSpecializedSubjects ?? true
        );
        setIncludeAttendance(data.switches.includeAttendance);
        setCareerMissingSubjectScoreAsZero(
          data.switches.careerMissingSubjectScoreAsZero ?? false
        );
      } catch (error) {
        if (!mounted) return;

        setRuleDetailMessage(
          error instanceof Error
            ? error.message
            : "수정 대상 환산규칙을 불러오지 못했습니다."
        );
      } finally {
        if (!mounted) return;
        setLoadingRuleDetail(false);
      }
    }

    loadRuleDetail();

    return () => {
      mounted = false;
    };
  }, [editingRuleId, isEditMode, ruleDetailReloadToken]);

  useEffect(() => {
    if (!syncingActivatedRuleId) return;
    if (loadingRuleDetail) return;
    if (editingRuleId !== syncingActivatedRuleId) return;

    if (ruleDetailMessage) {
      setSaveMessage({
        type: "error",
        text: ruleDetailMessage,
      });
      setSyncingActivatedRuleId(null);
      return;
    }

    setSaveMessage({
      type: "success",
      text: "활성화 이후 폼을 서버 저장본으로 다시 동기화했습니다.",
    });
    setSyncingActivatedRuleId(null);
  }, [editingRuleId, loadingRuleDetail, ruleDetailMessage, syncingActivatedRuleId]);

  const regionOptions = useMemo(() => {
    return uniqueStrings(admissionTargetCatalogRows.map((row) => row.region));
  }, [admissionTargetCatalogRows]);

  const universityOptions = useMemo(() => {
    if (!targetValues.region) return [];
    return uniqueStrings(
      admissionTargetCatalogRows
        .filter((row) => row.region === targetValues.region)
        .map((row) => row.university)
    );
  }, [admissionTargetCatalogRows, targetValues.region]);

  const admissionTypeOptions = useMemo(() => {
    if (!targetValues.region || !targetValues.university) return [];
    return uniqueStrings(
      admissionTargetCatalogRows
        .filter(
          (row) =>
            row.region === targetValues.region &&
            row.university === targetValues.university
        )
        .map((row) => row.admissionType)
    );
  }, [
    admissionTargetCatalogRows,
    targetValues.region,
    targetValues.university,
  ]);

  const trackOptions = useMemo(() => {
    if (
      !targetValues.region ||
      !targetValues.university ||
      !targetValues.admissionType
    ) {
      return [];
    }

    return uniqueStrings(
      admissionTargetCatalogRows
        .filter((row) => {
          if (row.region !== targetValues.region) return false;
          if (row.university !== targetValues.university) return false;
          if (row.admissionType !== targetValues.admissionType) return false;
          if (
            targetValues.admissionName &&
            row.admissionName !== targetValues.admissionName
          ) {
            return false;
          }
          return true;
        })
        .map((row) => row.track)
    );
  }, [
    admissionTargetCatalogRows,
    targetValues.admissionName,
    targetValues.admissionType,
    targetValues.region,
    targetValues.university,
  ]);

  const admissionNameOptions = useMemo(() => {
    if (
      !targetValues.region ||
      !targetValues.university ||
      !targetValues.admissionType
    ) {
      return [];
    }

    return uniqueStrings(
      admissionTargetCatalogRows
        .filter((row) => {
          if (row.region !== targetValues.region) return false;
          if (row.university !== targetValues.university) return false;
          if (row.admissionType !== targetValues.admissionType) return false;
          if (targetValues.track && row.track !== targetValues.track) return false;
          return true;
        })
        .map((row) => row.admissionName)
    );
  }, [
    admissionTargetCatalogRows,
    targetValues.admissionType,
    targetValues.region,
    targetValues.track,
    targetValues.university,
  ]);

  const collegeNameOptions = useMemo(() => {
    if (
      !targetValues.region ||
      !targetValues.university ||
      !targetValues.admissionType ||
      (!targetValues.track && !targetValues.admissionName)
    ) {
      return [];
    }

    return uniqueStrings(
      admissionTargetCatalogRows
        .filter((row) => {
          if (row.region !== targetValues.region) return false;
          if (row.university !== targetValues.university) return false;
          if (row.admissionType !== targetValues.admissionType) return false;
          if (targetValues.track && row.track !== targetValues.track) return false;
          if (
            targetValues.admissionName &&
            row.admissionName !== targetValues.admissionName
          ) {
            return false;
          }
          return true;
        })
        .map((row) => row.collegeName)
    );
  }, [
    admissionTargetCatalogRows,
    targetValues.admissionType,
    targetValues.region,
    targetValues.track,
    targetValues.admissionName,
    targetValues.university,
  ]);

  const recruitmentUnitOptions = useMemo(() => {
    if (
      !targetValues.region ||
      !targetValues.university ||
      !targetValues.admissionType ||
      (!targetValues.track && !targetValues.admissionName)
    ) {
      return [];
    }

    return uniqueStrings(
      admissionTargetCatalogRows
        .filter((row) => {
          if (row.region !== targetValues.region) return false;
          if (row.university !== targetValues.university) return false;
          if (row.admissionType !== targetValues.admissionType) return false;
          if (
            targetValues.admissionName &&
            row.admissionName !== targetValues.admissionName
          ) {
            return false;
          }
          if (targetValues.track && row.track !== targetValues.track) return false;
          if (
            targetValues.collegeName &&
            row.collegeName !== targetValues.collegeName
          ) {
            return false;
          }
          return true;
        })
        .map((row) => row.recruitmentUnit)
    );
  }, [
    admissionTargetCatalogRows,
    targetValues.admissionName,
    targetValues.admissionType,
    targetValues.collegeName,
    targetValues.region,
    targetValues.track,
    targetValues.university,
  ]);

  const targetMatchRows = useMemo(() => {
    return admissionTargetCatalogRows.filter((row) => {
      if (targetValues.region && row.region !== targetValues.region) return false;
      if (targetValues.university && row.university !== targetValues.university) {
        return false;
      }
      if (
        targetValues.admissionType &&
        row.admissionType !== targetValues.admissionType
      ) {
        return false;
      }
      if (
        targetValues.admissionName &&
        row.admissionName !== targetValues.admissionName
      ) {
        return false;
      }
      if (targetValues.track && row.track !== targetValues.track) return false;
      if (
        targetValues.collegeName &&
        row.collegeName !== targetValues.collegeName
      ) {
        return false;
      }
      if (
        targetValues.recruitmentUnit &&
        row.recruitmentUnit !== targetValues.recruitmentUnit
      ) {
        return false;
      }
      return true;
    });
  }, [admissionTargetCatalogRows, targetValues]);

  const requiredTargetReady = useMemo(() => {
    return (
      !!targetValues.region &&
      !!targetValues.university &&
      !!targetValues.admissionType
    );
  }, [targetValues]);

  const canActivateSave =
    requiredTargetReady && !loadingAdmissionTargets && !loadingTestScore;

const targetApplyScopeMessage = useMemo(() => {
  if (!requiredTargetReady) {
    return "지역, 대학, 전형유형을 선택하면 실제 반영 범위를 확인할 수 있습니다.";
  }

  if (targetValues.recruitmentUnit) {
    return "현재 모드: 선택한 모집단위 1건에만 같은 성적을 반영합니다. 같은 단과대학에 더 넓은 규칙이 있어도 모집단위 규칙이 가장 먼저 적용됩니다.";
  }

  if (targetValues.collegeName) {
    return `현재 모드: 지역부터 단과대학까지 일치하는 모든 모집단위 ${targetMatchRows.length}건에 같은 성적을 반영합니다. 단, 같은 단과대학 안에 모집단위까지 별도 설정한 규칙이 있으면 해당 모집단위에는 그 규칙이 우선 적용됩니다.`;
  }

  if (targetValues.track && targetValues.admissionName) {
    return `현재 모드: 지역부터 계열과 전형명까지 함께 일치하는 모든 모집단위 ${targetMatchRows.length}건에 같은 성적을 반영합니다. 단과대학 또는 모집단위까지 더 세부적으로 설정된 규칙이 있으면 그 규칙이 먼저 적용됩니다.`;
  }

  if (targetValues.admissionName) {
    return `현재 모드: 지역부터 전형명까지 일치하는 모든 모집단위 ${targetMatchRows.length}건에 같은 성적을 반영합니다. 단과대학 또는 모집단위까지 더 세부적으로 설정된 규칙이 있으면 그 규칙이 먼저 적용됩니다.`;
  }

  if (targetValues.track) {
    return `현재 모드: 지역부터 계열까지 일치하는 모든 모집단위 ${targetMatchRows.length}건에 같은 성적을 반영합니다. 전형명, 단과대학, 모집단위 규칙이 있으면 더 세부적인 규칙이 우선 적용됩니다.`;
  }

  return `현재 모드: 지역부터 전형유형까지 일치하는 모든 모집단위 ${targetMatchRows.length}건에 같은 성적을 반영합니다.`;
}, [
  requiredTargetReady,
  targetMatchRows.length,
  targetValues.admissionName,
  targetValues.collegeName,
  targetValues.recruitmentUnit,
  targetValues.track,
]);

const targetApplyScopeChipLabel = useMemo(() => {
  if (!requiredTargetReady) {
    return "적용 범위 확인 전";
  }

  if (targetValues.recruitmentUnit) {
    return "모집단위 우선 적용";
  }

  if (targetValues.collegeName) {
    return "단과대학 기준 적용";
  }

  if (targetValues.track && targetValues.admissionName) {
    return "계열+전형명 기준 적용";
  }

  if (targetValues.admissionName) {
    return "전형명 기준 적용";
  }

  if (targetValues.track) {
    return "계열 기준 적용";
  }

  return "전형유형 기준 적용";
}, [
  requiredTargetReady,
  targetValues.admissionName,
  targetValues.collegeName,
  targetValues.recruitmentUnit,
  targetValues.track,
]);

  const filledTestRows = useMemo(() => {
    return testRows.filter((row) =>
      [
        row.academicTerm,
        row.subjectGroup,
        row.completionType,
        row.subjectName,
        row.credits,
        row.rawScore,
        row.averageScore,
        row.standardDeviation,
        row.achievement,
        row.grade,
      ].some((value) => value?.trim())
    );
  }, [testRows]);

  const effectiveIncludeCommonSubjects =
    includeCommonGeneralSubjects && includeCommonSubjects;
  const effectiveIncludeRegularElectiveSubjects =
    includeCommonGeneralSubjects && includeRegularElectiveSubjects;

  const commonTestRows = useMemo(() => {
    return filledTestRows.filter(
      (row) =>
        !isCareerOrSpecializedRow(row) &&
        shouldIncludeCommonPoolRow(
          row,
          effectiveIncludeCommonSubjects,
          effectiveIncludeRegularElectiveSubjects
        )
    );
  }, [
    effectiveIncludeCommonSubjects,
    effectiveIncludeRegularElectiveSubjects,
    filledTestRows,
  ]);

  const careerTestRows = useMemo(() => {
    return filledTestRows.filter(
      (row) =>
        isCareerOrSpecializedRow(row) &&
        shouldIncludeCareerPoolRow(
          row,
          includeCareerSelectionSubjects,
          includeSpecializedSubjects
        )
    );
  }, [
    filledTestRows,
    includeCareerSelectionSubjects,
    includeSpecializedSubjects,
  ]);

  const selectedCommonSubjectLabels = useMemo(() => {
    return commonSubjectKeys.filter(
      (subjectLabel) => commonSubjectSelections[subjectLabel] === true
    );
  }, [commonSubjectSelections]);

  const selectedCareerSubjectLabels = useMemo(() => {
    return careerSubjectKeys.filter(
      (subjectLabel) => careerSubjectSelections[subjectLabel] === true
    );
  }, [careerSubjectSelections]);

  const integratedSelectedCommonSubjectLabelCount = useMemo(() => {
    return selectedCommonSubjectLabels.length;
  }, [selectedCommonSubjectLabels]);

  const hasSelectedCareerSubjects = selectedCareerSubjectLabels.length > 0;
  const hasEnabledCareerCategory =
    includeCareerSelectionSubjects || includeSpecializedSubjects;
  const hasActiveCareerSelection =
    hasSelectedCareerSubjects && hasEnabledCareerCategory;

  const isCareerAchievementInputDisabled =
    subjectCalculationMode === "integrated"
      ? isSaving
      : !hasActiveCareerSelection || isSaving;

  const careerAchievementSectionTitle =
    subjectCalculationMode === "integrated"
      ? "통합 선발형 진로선택/전문교과 성취도 환산 설정"
      : "진로선택/전문교과 반영 설정";

  const integratedSelectionModeLabel =
    integratedSelectionMode === "all_selected"
      ? "선택 교과 전체 반영"
      : "과목수 제한 반영";

  const effectiveCareerSocialScienceSelectionMode = useMemo(() => {
    return resolveEffectiveCareerSocialScienceSelectionMode({
      subjectCalculationMode,
      socialScienceSelectionMode,
      careerSocialScienceSelectionMode,
    });
  }, [
    careerSocialScienceSelectionMode,
    socialScienceSelectionMode,
    subjectCalculationMode,
  ]);

  useEffect(() => {
    if (
      subjectCalculationMode === "integrated" &&
      socialScienceSelectionMode === "best_group" &&
      careerSocialScienceSelectionMode !== "best_group"
    ) {
      setCareerSocialScienceSelectionMode("best_group");
    }
  }, [
    careerSocialScienceSelectionMode,
    socialScienceSelectionMode,
    subjectCalculationMode,
  ]);

  function resetFormInputs() {
    setTargetValues({ ...initialTargetValues });
    setSubjectCalculationMode(DEFAULT_SUBJECT_CALCULATION_MODE);
    setIntegratedSelectionMode(DEFAULT_INTEGRATED_SELECTION_MODE);
    setIntegratedTotalReflectionCount(DEFAULT_INTEGRATED_TOTAL_REFLECTION_COUNT);
    setIntegratedMaxCareerReflectionCount(
      DEFAULT_INTEGRATED_MAX_CAREER_REFLECTION_COUNT
    );
    setIntegratedMaxPerSubjectReflectionCount(
      DEFAULT_INTEGRATED_MAX_PER_SUBJECT_REFLECTION_COUNT
    );
    setIntegratedKoreanEnglishMathReflectionCount(
      DEFAULT_INTEGRATED_KOREAN_ENGLISH_MATH_REFLECTION_COUNT
    );
    setIntegratedKoreanMathReflectionCount(
      DEFAULT_INTEGRATED_KOREAN_MATH_REFLECTION_COUNT
    );

    setCommonSubjectSelections({ ...initialCommonSubjectSelections });
    setCommonUseAllSubjects({ ...initialCommonUseAllSubjects });
    setCommonReflectionCounts({ ...initialCommonReflectionCounts });
    setCommonWeights({ ...initialCommonWeights });
    setCommonWeightMode(DEFAULT_COMMON_WEIGHT_MODE);
    setCommonRankWeights({ ...initialCommonRankWeights });
    setCommonSelectionMode(DEFAULT_COMMON_SELECTION_MODE);
    setCommonTopReflectionCount(DEFAULT_COMMON_TOP_REFLECTION_COUNT);
    setCommonMaxPerSubjectReflectionCount(
      DEFAULT_COMMON_MAX_PER_SUBJECT_REFLECTION_COUNT
    );

    setGradeScoreMap({ ...initialGradeScoreMap });

    setCareerSubjectSelections({ ...initialCareerSubjectSelections });
    setCareerUseAllSubjects({ ...initialCareerUseAllSubjects });
    setCareerReflectionCounts({ ...initialCareerReflectionCounts });
    setCareerSelectionMode(DEFAULT_CAREER_SELECTION_MODE);
    setCareerTopReflectionCount(DEFAULT_CAREER_TOP_REFLECTION_COUNT);
    setCareerAchievementScores({ ...initialCareerAchievementScores });
    setCareerAchievementFormulaName(INITIAL_CAREER_ACHIEVEMENT_FORMULA_NAME);
    setCareerAchievementFormulaBody("");
    setCareerAchievementScoreMode("direct_score");
    setCareerAchievementAutoGradeMode(
      DEFAULT_CAREER_ACHIEVEMENT_AUTO_GRADE_MODE
    );
    setCareerAchievementAutoGradeRatios({
      ...initialCareerAchievementAutoGradeRatios,
    });
    setAchievementRatioScoreRows(
      normalizeAchievementRatioScoreRows(undefined, initialGradeScoreMap)
    );

    setAttendanceRows(defaultAttendanceRows.map((row) => ({ ...row })));

    setFormulaName(INITIAL_FORMULA_NAME);
    setFormulaBody(getDefaultFormulaBody(DEFAULT_SUBJECT_CALCULATION_MODE));
    setFormulaMemo("");
    setScoreTableBinding({ ...DEFAULT_SCORE_TABLE_BINDING });
    setScoreTableRows([]);

    setApplyCustomCommonFormula(false);
    setCommonCustomFormulaBody("");

    setSocialScienceSelectionMode("combined_subjects");
    setCareerSocialScienceSelectionMode("separate");
    setIncludeSecondForeignLanguageInEnglish(false);
    setIncludeKoreanHistoryInSocial(false);
    setIncludeKoreanHistoryInSocialScience(false);
    setIncludeKoreanHistoryInSocialWhenBestGroup(false);

    setApplyUnitWeight(true);
    setApplyCommonWeight(false);
    setApplyConvertedScore(true);
    setIncludeCommonGeneralSubjects(true);
    setIncludeCommonSubjects(true);
    setIncludeRegularElectiveSubjects(true);
    setIncludeCareerSelectionSubjects(true);
    setIncludeSpecializedSubjects(true);
    setIncludeAttendance(false);
    setCareerMissingSubjectScoreAsZero(false);

    setSaveMessage(null);
    setRuleDetailMessage("");
  }

  function updateTargetValue<K extends keyof TargetValues>(
    key: K,
    value: TargetValues[K]
  ) {
    setTargetValues((prev) => {
      if (key === "region") {
        return {
          ...prev,
          region: value,
          university: "",
          admissionType: "",
          admissionName: "",
          track: "",
          collegeName: "",
          recruitmentUnit: "",
        };
      }

      if (key === "university") {
        return {
          ...prev,
          university: value,
          admissionType: "",
          admissionName: "",
          track: "",
          collegeName: "",
          recruitmentUnit: "",
        };
      }

      if (key === "admissionType") {
        return {
          ...prev,
          admissionType: value,
          admissionName: "",
          track: "",
          collegeName: "",
          recruitmentUnit: "",
        };
      }

      if (key === "track") {
        return {
          ...prev,
          track: value,
          collegeName: "",
          recruitmentUnit: "",
        };
      }

      if (key === "admissionName") {
        return {
          ...prev,
          admissionName: value,
          collegeName: "",
          recruitmentUnit: "",
        };
      }

      return {
        ...prev,
        [key]: value,
      };
    });
  }
  function handleChangeSubjectCalculationMode(nextMode: SubjectCalculationMode) {
    const previousDefault = getDefaultFormulaBody(subjectCalculationMode);
    const nextDefault = getDefaultFormulaBody(nextMode);

    setSubjectCalculationMode(nextMode);
    setFormulaBody((prev) => {
      const trimmed = normalizeText(prev);

      if (
        !trimmed ||
        trimmed === previousDefault ||
        trimmed === DEFAULT_SEPARATE_FORMULA_BODY ||
        trimmed === DEFAULT_INTEGRATED_FORMULA_BODY ||
        trimmed === LEGACY_DEFAULT_SEPARATE_FORMULA_BODY ||
        trimmed === LEGACY_DEFAULT_INTEGRATED_FORMULA_BODY ||
        trimmed === LEGACY_DEFAULT_OLD_INTEGRATED_FORMULA_BODY
      ) {
        return nextDefault;
      }

      return prev;
    });

    if (nextMode === "integrated") {
      setCareerUseAllSubjects(createBooleanMap(careerSubjectKeys, false));
    }
  }

  function handleChangeCommonSubjectSelection(
    subjectLabel: string,
    checked: boolean
  ) {
    setCommonSubjectSelections((prev) => ({
      ...prev,
      [subjectLabel]: checked,
    }));

    if (checked) {
      setCommonReflectionCounts((prev) => ({
        ...prev,
        [subjectLabel]:
          prev[subjectLabel] || initialCommonReflectionCounts[subjectLabel] || "",
      }));

      setCommonWeights((prev) => ({
        ...prev,
        [subjectLabel]:
          prev[subjectLabel] || initialCommonWeights[subjectLabel] || "",
      }));

      return;
    }

    setCommonUseAllSubjects((prev) => ({
      ...prev,
      [subjectLabel]: false,
    }));

    setCommonReflectionCounts((prev) => ({
      ...prev,
      [subjectLabel]: "",
    }));

    setCommonWeights((prev) => ({
      ...prev,
      [subjectLabel]: "",
    }));
  }

  function handleChangeCommonUseAllSubjects(
    subjectLabel: string,
    checked: boolean
  ) {
    if (!commonSubjectSelections[subjectLabel]) return;
    if (subjectCalculationMode === "integrated") return;

    setCommonUseAllSubjects((prev) => ({
      ...prev,
      [subjectLabel]: checked,
    }));

    setCommonReflectionCounts((prev) => ({
      ...prev,
      [subjectLabel]: checked
        ? ""
        : prev[subjectLabel] || initialCommonReflectionCounts[subjectLabel] || "",
    }));
  }

  function handleChangeCommonReflectionCount(
    subjectLabel: string,
    value: string
  ) {
    if (!commonSubjectSelections[subjectLabel]) return;
    if (commonUseAllSubjects[subjectLabel]) return;
    if (subjectCalculationMode === "integrated") return;

    setCommonReflectionCounts((prev) => ({
      ...prev,
      [subjectLabel]: value,
    }));
  }

  function handleChangeCommonWeight(subjectLabel: string, value: string) {
    if (!commonSubjectSelections[subjectLabel]) return;

    setCommonWeights((prev) => ({
      ...prev,
      [subjectLabel]: value,
    }));
  }

  function handleChangeCommonRankWeight(rankKey: string, value: string) {
    if (!commonRankWeightKeys.includes(rankKey)) return;

    setCommonRankWeights((prev) => ({
      ...prev,
      [rankKey]: value,
    }));
  }

  function handleChangeCareerSubjectSelection(
    subjectLabel: CareerSubjectKey,
    checked: boolean
  ) {
    setCareerSubjectSelections((prev) => ({
      ...prev,
      [subjectLabel]: checked,
    }));

    if (checked) {
      setCareerReflectionCounts((prev) => ({
        ...prev,
        [subjectLabel]:
          prev[subjectLabel] || initialCareerReflectionCounts[subjectLabel] || "",
      }));
      return;
    }

    setCareerUseAllSubjects((prev) => ({
      ...prev,
      [subjectLabel]: false,
    }));

    setCareerReflectionCounts((prev) => ({
      ...prev,
      [subjectLabel]: "",
    }));
  }

  function handleChangeCareerUseAllSubjects(
    subjectLabel: CareerSubjectKey,
    checked: boolean
  ) {
    if (!careerSubjectSelections[subjectLabel]) return;
    if (subjectCalculationMode === "integrated") return;

    setCareerUseAllSubjects((prev) => ({
      ...prev,
      [subjectLabel]: checked,
    }));

    setCareerReflectionCounts((prev) => ({
      ...prev,
      [subjectLabel]: checked
        ? ""
        : prev[subjectLabel] || initialCareerReflectionCounts[subjectLabel] || "",
    }));
  }

  function handleChangeCareerReflectionCount(
    subjectLabel: CareerSubjectKey,
    value: string
  ) {
    if (!careerSubjectSelections[subjectLabel]) return;
    if (careerUseAllSubjects[subjectLabel]) return;
    if (subjectCalculationMode === "integrated") return;

    setCareerReflectionCounts((prev) => ({
      ...prev,
      [subjectLabel]: value,
    }));
  }

  function normalizeCommonSubjectPayload() {
    const nextSelections: CommonSubjectSelections = {};
    const nextUseAllSubjects: CommonUseAllSubjects = {};
    const nextReflectionCounts: CommonReflectionCounts = {};
    const nextWeights: CommonWeights = {};

    for (const subjectLabel of commonSubjectKeys) {
      const selected = commonSubjectSelections[subjectLabel] === true;

      nextSelections[subjectLabel] = selected;

      if (!selected) {
        nextUseAllSubjects[subjectLabel] = false;
        nextReflectionCounts[subjectLabel] = "";
        nextWeights[subjectLabel] = "";
        continue;
      }

      if (
        subjectCalculationMode === "integrated" ||
        commonSelectionMode === "top_n_across_selected_subjects"
      ) {
        nextUseAllSubjects[subjectLabel] = false;
        nextReflectionCounts[subjectLabel] = "";
        nextWeights[subjectLabel] = commonWeights[subjectLabel] ?? "";
        continue;
      }

      const useAllSubjects = commonUseAllSubjects[subjectLabel] === true;

      nextUseAllSubjects[subjectLabel] = useAllSubjects;
      nextReflectionCounts[subjectLabel] = useAllSubjects
        ? ""
        : commonReflectionCounts[subjectLabel] ?? "";
      nextWeights[subjectLabel] = commonWeights[subjectLabel] ?? "";
    }

    return {
      commonSubjectSelections: nextSelections,
      commonUseAllSubjects: nextUseAllSubjects,
      commonReflectionCounts: nextReflectionCounts,
      commonWeights: nextWeights,
      commonRankWeights: normalizeCommonRankWeights(commonRankWeights),
    };
  }

  function normalizeCareerSubjectPayload() {
    const nextSelections = { ...initialCareerSubjectSelections };
    const nextUseAllSubjects = { ...initialCareerUseAllSubjects };
    const nextReflectionCounts = { ...initialCareerReflectionCounts };
    for (const subjectLabel of careerSubjectKeys) {
      const selected = careerSubjectSelections[subjectLabel] === true;

      nextSelections[subjectLabel] = selected;

      if (!selected) {
        nextUseAllSubjects[subjectLabel] = false;
        nextReflectionCounts[subjectLabel] = "";
        continue;
      }

      if (subjectCalculationMode === "integrated") {
        nextUseAllSubjects[subjectLabel] = false;
        nextReflectionCounts[subjectLabel] = "";
        continue;
      }

      if (careerSelectionMode === "top_n_across_selected_subjects") {
        nextUseAllSubjects[subjectLabel] = false;
        nextReflectionCounts[subjectLabel] = "";
        continue;
      }

      const useAllSubjects = careerUseAllSubjects[subjectLabel] === true;
      nextUseAllSubjects[subjectLabel] = useAllSubjects;
      nextReflectionCounts[subjectLabel] = useAllSubjects
        ? ""
        : careerReflectionCounts[subjectLabel] ?? "";
    }

    return {
      careerSubjectSelections: nextSelections,
      careerUseAllSubjects: nextUseAllSubjects,
      careerReflectionCounts: nextReflectionCounts,
    };
  }

  function validateCommonSubjectInputs() {
    if (!includeCommonGeneralSubjects) {
      return null;
    }

    const selectedSubjects = commonSubjectKeys.filter(
      (subjectLabel) => commonSubjectSelections[subjectLabel] === true
    );

    if (selectedSubjects.length === 0) {
      return "공통/일반선택 반영 교과를 최소 1개 이상 선택해 주세요.";
    }

    if (subjectCalculationMode === "integrated") {
      const integratedSelectionValidationMessage =
        getIntegratedCountLimitValidationMessage({
          integratedSelectionMode,
          integratedTotalReflectionCount,
          integratedMaxCareerReflectionCount,
          integratedMaxPerSubjectReflectionCount,
          integratedKoreanEnglishMathReflectionCount,
          integratedKoreanMathReflectionCount,
          integratedSelectedCommonSubjectLabelCount,
        });

      if (integratedSelectionValidationMessage) {
        return integratedSelectionValidationMessage;
      }

      if (applyCommonWeight) {
        if (commonWeightMode === "by_rank") {
          for (let index = 0; index < selectedSubjects.length; index += 1) {
            const weight = normalizeText(commonRankWeights[String(index + 1)]);

            if (!weight) {
              return `${index + 1}순위 가중치를 입력해 주세요.`;
            }
          }
        } else {
          for (const subjectLabel of selectedSubjects) {
            const weight = normalizeText(commonWeights[subjectLabel]);

            if (!weight) {
              return `${subjectLabel} 가중치를 입력해 주세요.`;
            }
          }
        }
      }

      return null;
    }

    if (commonSelectionMode === "top_n_across_selected_subjects") {
      const topCount = getReflectionCount(commonTopReflectionCount);
      const maxPerSubjectCount = getReflectionCount(
        commonMaxPerSubjectReflectionCount
      );

      if (topCount <= 0) {
        return "공통/일반선택 상위 반영 과목 수를 1 이상 입력해 주세요.";
      }

      if (
        maxPerSubjectCount > 0 &&
        selectedSubjects.length > 0 &&
        maxPerSubjectCount * selectedSubjects.length < topCount
      ) {
        return "한 교과당 최대 과목수 설정으로는 공통/일반선택 상위 반영 과목 수를 채울 수 없습니다. 선택 교과 수를 늘리거나 한 교과당 최대 과목수를 높여 주세요.";
      }

      if (applyCommonWeight) {
        if (commonWeightMode === "by_rank") {
          for (let index = 0; index < selectedSubjects.length; index += 1) {
            const weight = normalizeText(commonRankWeights[String(index + 1)]);

            if (!weight) {
              return `${index + 1}순위 가중치를 입력해 주세요.`;
            }
          }
        } else {
          for (const subjectLabel of selectedSubjects) {
            const weight = normalizeText(commonWeights[subjectLabel]);

            if (!weight) {
              return `${subjectLabel} 가중치를 입력해 주세요.`;
            }
          }
        }
      }

      return null;
    }

    for (const subjectLabel of selectedSubjects) {
      const useAllSubjects = commonUseAllSubjects[subjectLabel] === true;
      const reflectionCount = getReflectionCount(
        commonReflectionCounts[subjectLabel]
      );
      const weight = normalizeText(commonWeights[subjectLabel]);

      if (!useAllSubjects && reflectionCount <= 0) {
        return `${subjectLabel} 반영 과목 수를 입력해 주세요.`;
      }

      if (applyCommonWeight && commonWeightMode === "by_subject" && !weight) {
        return `${subjectLabel} 가중치를 입력해 주세요.`;
      }
    }

    if (applyCommonWeight && commonWeightMode === "by_rank") {
      for (let index = 0; index < selectedSubjects.length; index += 1) {
        const weight = normalizeText(commonRankWeights[String(index + 1)]);

        if (!weight) {
          return `${index + 1}순위 가중치를 입력해 주세요.`;
        }
      }
    }

    return null;
  }

  function validateCareerGroupInputs() {
    if (!hasActiveCareerSelection) {
      return null;
    }

    if (careerAchievementScoreMode === "direct_score") {
      for (const level of ["A", "B", "C"] as const) {
        if (parseNumber(careerAchievementScores[level]) == null) {
          return `성취도 ${level} 점수를 입력해 주세요.`;
        }
      }
    } else if (
      careerAchievementAutoGradeMode === "fixed_ratio_percentile_auto"
    ) {
      const careerRowsNeedingRatio = filledTestRows.filter(
        (row) =>
          isCareerOrSpecializedRow(row) &&
          ["A", "B", "C"].includes(row.achievement.trim().toUpperCase())
      );

      for (const row of careerRowsNeedingRatio) {
        const achievement = row.achievement.trim().toUpperCase() as "A" | "B" | "C";
        const missingARatio = parseNumber(row.achievementARatio) == null;
        const missingBRatio = parseNumber(row.achievementBRatio) == null;
        const missingCRatio = parseNumber(row.achievementCRatio) == null;

        if (achievement === "A") {
          continue;
        }

        if (achievement === "B" && (missingARatio || missingBRatio)) {
          return `테스트셋의 진로선택/전문교과 ${row.subjectName || row.subjectGroup} 행에 A비율과 B비율을 입력해 주세요.`;
        }

        if (achievement === "C" && (missingARatio || missingBRatio || missingCRatio)) {
          return `테스트셋의 진로선택/전문교과 ${row.subjectName || row.subjectGroup} 행에 A비율, B비율, C비율을 입력해 주세요.`;
        }
      }
    } else {
      for (const level of ["A", "B", "C"] as const) {
        const inputGrade = careerAchievementScores[level] ?? "";
        if (parseNumber(inputGrade) == null) {
          return `성취도 ${level} 대응 등급을 입력해 주세요.`;
        }

        if (
          resolveAchievementRatioConvertedScore(
            inputGrade,
            achievementRatioScoreRows,
            gradeScoreMap
          ) == null
        ) {
          return `성취도 ${level} 대응 등급에 맞는 성취도 비율법 환산점수를 입력해 주세요.`;
        }
      }
    }

    if (subjectCalculationMode === "integrated") {
      return null;
    }

    if (careerSelectionMode === "top_n_across_selected_subjects") {
      if (getReflectionCount(careerTopReflectionCount) <= 0) {
        return "상위 반영 과목 수를 1 이상 입력해 주세요.";
      }

      return null;
    }

    for (const subjectLabel of selectedCareerSubjectLabels) {
      const useAllSubjects = careerUseAllSubjects[subjectLabel] === true;
      const reflectionCount = getReflectionCount(
        careerReflectionCounts[subjectLabel]
      );

      if (!useAllSubjects && reflectionCount <= 0) {
        return `${subjectLabel} 진로선택/전문교과 반영 과목 수를 입력해 주세요.`;
      }
    }

    return null;
  }

  const isAutoCareerAchievementGradeMode =
    careerAchievementScoreMode === "ratio_grade" &&
    careerAchievementAutoGradeMode === "fixed_ratio_percentile_auto";

  const resolvedCareerAchievementGradeInputs = useMemo(
    () =>
      isAutoCareerAchievementGradeMode
        ? {
            A: "1",
            B: "",
            C: "",
          }
        : careerAchievementScores,
    [
      achievementRatioScoreRows,
      careerAchievementAutoGradeRatios,
      careerAchievementScores,
      isAutoCareerAchievementGradeMode,
    ]
  );

  const effectiveCareerAchievementScores = useMemo(
    () =>
      resolveCareerAchievementScoreInputs(
        careerAchievementScoreMode,
        resolvedCareerAchievementGradeInputs,
        achievementRatioScoreRows,
        gradeScoreMap
      ),
    [
      achievementRatioScoreRows,
      careerAchievementScoreMode,
      gradeScoreMap,
      resolvedCareerAchievementGradeInputs,
    ]
  );

  const careerAchievementOptions = useMemo(
    () => ({
      scoreMode: careerAchievementScoreMode,
      autoGradeMode: careerAchievementAutoGradeMode,
      ratioRows: achievementRatioScoreRows,
      gradeScoreMap,
    }),
    [
      achievementRatioScoreRows,
      careerAchievementAutoGradeMode,
      careerAchievementScoreMode,
      gradeScoreMap,
    ]
  );

  const integratedSelectionResult = useMemo(() => {
    const emptyCommonGrouped = createRowMap(commonSubjectKeys);
    const emptyCareerGrouped = createRowMap(careerSubjectKeys);

    if (subjectCalculationMode !== "integrated") {
      return {
        commonGrouped: emptyCommonGrouped,
        careerGrouped: emptyCareerGrouped,
        selectedRows: [] as TestScoreRow[],
        selectedCareerRows: [] as TestScoreRow[],
      };
    }

    const isCountLimited = integratedSelectionMode === "count_limit";
    const totalIsAllSubjects =
      isCountLimited && isAllSubjectCountValue(integratedTotalReflectionCount);
    const totalLimit = isCountLimited && !totalIsAllSubjects
      ? getReflectionCount(integratedTotalReflectionCount)
      : 0;
    const maxCareerLimit = isCountLimited
      ? getReflectionCount(integratedMaxCareerReflectionCount)
      : 0;
    const maxPerSubjectLimit = isCountLimited
      ? getReflectionCount(integratedMaxPerSubjectReflectionCount)
      : 0;
    const koreanEnglishMathLimit = isCountLimited
      ? getReflectionCount(integratedKoreanEnglishMathReflectionCount)
      : 0;
    const koreanMathLimit = isCountLimited
      ? getReflectionCount(integratedKoreanMathReflectionCount)
      : 0;

    if (isCountLimited && !totalIsAllSubjects && totalLimit <= 0) {
      return {
        commonGrouped: emptyCommonGrouped,
        careerGrouped: emptyCareerGrouped,
        selectedRows: [] as TestScoreRow[],
        selectedCareerRows: [] as TestScoreRow[],
      };
    }

    type IntegratedCandidate =
      | {
          row: TestScoreRow;
          kind: "career";
          commonSubject: string;
          careerSubject: CareerSubjectKey;
          bestGroupBucket: null;
        }
      | {
          row: TestScoreRow;
          kind: "common";
          commonSubject: string;
          careerSubject: null;
          bestGroupBucket: "social" | "science" | null;
        };

    const rawCandidates: Array<IntegratedCandidate | null> = filledTestRows.map(
      (row) => {
        if (isCareerOrSpecializedRow(row)) {
          if (
            !shouldIncludeCareerPoolRow(
              row,
              includeCareerSelectionSubjects,
              includeSpecializedSubjects
            )
          ) {
            return null;
          }

          const assignedCareerSubject = getMatchedCareerSubjectLabelForSelection(
            row,
            selectedCareerSubjectLabels
          );

          if (!assignedCareerSubject) {
            return null;
          }

          return {
            row,
            kind: "career",
            commonSubject: assignedCareerSubject,
            careerSubject: assignedCareerSubject,
            bestGroupBucket: null,
          };
        }

        if (
          !shouldIncludeCommonPoolRow(
            row,
            effectiveIncludeCommonSubjects,
            effectiveIncludeRegularElectiveSubjects
          )
        ) {
          return null;
        }

        const useIntegratedBestGroupForCommon =
          socialScienceSelectionMode === "best_group" &&
          selectedCommonSubjectLabels.includes("사회/과학");

        if (useIntegratedBestGroupForCommon) {
          const bestGroupBucket =
            isSocialRow(row) ||
            (includeKoreanHistoryInSocialWhenBestGroup && isKoreanHistoryRow(row))
              ? "social"
              : isScienceRow(row)
              ? "science"
              : null;

          if (bestGroupBucket) {
            return {
              row,
              kind: "common",
              commonSubject: "사회/과학",
              careerSubject: null,
              bestGroupBucket,
            };
          }
        }

        const assignedCommonSubject = getMatchedCommonSubjectLabelForSelection(
          row,
          selectedCommonSubjectLabels,
          {
            includeSecondForeignLanguageInEnglish,
            includeKoreanHistoryInSocial,
            includeKoreanHistoryInSocialScience,
            socialScienceSelectionMode,
          }
        );

        if (!assignedCommonSubject) {
          return null;
        }

        return {
          row,
          kind: "common",
          commonSubject: assignedCommonSubject,
          careerSubject: null,
          bestGroupBucket: null,
        };
      }
    );

    const candidates: IntegratedCandidate[] = (() => {
      const sortedCandidates = rawCandidates
        .filter((item): item is IntegratedCandidate => item !== null)
        .sort((a, b) => compareRowsForSelection(a.row, b.row));

      const useIntegratedBestGroupForCommon =
        socialScienceSelectionMode === "best_group" &&
        selectedCommonSubjectLabels.includes("사회/과학");

      if (!useIntegratedBestGroupForCommon) {
        return sortedCandidates;
      }

      const socialCandidates = sortedCandidates.filter(
        (candidate) =>
          candidate.kind === "common" &&
          candidate.commonSubject === "사회/과학" &&
          candidate.bestGroupBucket === "social"
      );
      const scienceCandidates = sortedCandidates.filter(
        (candidate) =>
          candidate.kind === "common" &&
          candidate.commonSubject === "사회/과학" &&
          candidate.bestGroupBucket === "science"
      );

      const socialAverage = calculateSubjectAverageForRows(
        socialCandidates.map((candidate) => candidate.row),
        gradeScoreMap,
        applyConvertedScore,
        applyUnitWeight,
        effectiveCareerAchievementScores,
        careerAchievementOptions
      );
      const scienceAverage = calculateSubjectAverageForRows(
        scienceCandidates.map((candidate) => candidate.row),
        gradeScoreMap,
        applyConvertedScore,
        applyUnitWeight,
        effectiveCareerAchievementScores,
        careerAchievementOptions
      );

      const pickedBucket =
        socialAverage == null && scienceAverage == null
          ? null
          : socialAverage == null
          ? "science"
          : scienceAverage == null
          ? "social"
          : socialAverage >= scienceAverage
          ? "social"
          : "science";

      return sortedCandidates.filter((candidate) => {
        if (
          candidate.kind !== "common" ||
          candidate.commonSubject !== "사회/과학"
        ) {
          return true;
        }

        if (pickedBucket == null) {
          return false;
        }

        return candidate.bestGroupBucket === pickedBucket;
      });
    })();

    const commonGrouped = createRowMap(commonSubjectKeys);
    const careerGrouped = createRowMap(careerSubjectKeys);
    const selectedRows: TestScoreRow[] = [];
    const selectedCareerRows: TestScoreRow[] = [];
    const selectedSubjectCounts = new Map<string, number>();
    const selectedKoreanEnglishMathCount = { current: 0 };
    const selectedKoreanMathCount = { current: 0 };

    const canSelectCandidate = (candidate: IntegratedCandidate) => {
      if (
        koreanEnglishMathLimit > 0 &&
        isKoreanEnglishMathSubjectLabel(candidate.commonSubject) &&
        selectedKoreanEnglishMathCount.current >= koreanEnglishMathLimit
      ) {
        return false;
      }

      if (
        koreanMathLimit > 0 &&
        isKoreanMathSubjectLabel(candidate.commonSubject) &&
        selectedKoreanMathCount.current >= koreanMathLimit
      ) {
        return false;
      }

      if (maxPerSubjectLimit <= 0) {
        return true;
      }

      if (candidate.kind !== "common") {
        return true;
      }

      const currentCount = selectedSubjectCounts.get(candidate.commonSubject) ?? 0;
      return currentCount < maxPerSubjectLimit;
    };

    const applyCandidate = (candidate: IntegratedCandidate) => {
      commonGrouped[candidate.commonSubject].push(candidate.row);
      selectedRows.push(candidate.row);
      if (isKoreanEnglishMathSubjectLabel(candidate.commonSubject)) {
        selectedKoreanEnglishMathCount.current += 1;
      }
      if (isKoreanMathSubjectLabel(candidate.commonSubject)) {
        selectedKoreanMathCount.current += 1;
      }
      if (candidate.kind === "common") {
        selectedSubjectCounts.set(
          candidate.commonSubject,
          (selectedSubjectCounts.get(candidate.commonSubject) ?? 0) + 1
        );
      }

      if (candidate.kind === "career" && candidate.careerSubject) {
        careerGrouped[candidate.careerSubject].push(candidate.row);
        selectedCareerRows.push(candidate.row);
      }
    };

    if (!isCountLimited) {
      for (const candidate of candidates) {
        applyCandidate(candidate);
      }

      return {
        commonGrouped,
        careerGrouped,
        selectedRows,
        selectedCareerRows,
      };
    }

    if (totalIsAllSubjects) {
      let selectedCareerCount = 0;

      for (const candidate of candidates) {
        if (!canSelectCandidate(candidate)) {
          continue;
        }

        if (candidate.kind === "career") {
          if (maxCareerLimit > 0 && selectedCareerCount >= maxCareerLimit) {
            continue;
          }

          applyCandidate(candidate);
          selectedCareerCount += 1;
          continue;
        }

        applyCandidate(candidate);
      }

      return {
        commonGrouped,
        careerGrouped,
        selectedRows,
        selectedCareerRows,
      };
    }

    if (maxCareerLimit <= 0) {
      for (const candidate of candidates) {
        if (selectedRows.length >= totalLimit) {
          break;
        }

        if (!canSelectCandidate(candidate)) {
          continue;
        }

        applyCandidate(candidate);
      }

      return {
        commonGrouped,
        careerGrouped,
        selectedRows,
        selectedCareerRows,
      };
    }

    let selectedCareerCount = 0;

    for (const candidate of candidates) {
      if (selectedRows.length >= totalLimit) {
        break;
      }

      if (!canSelectCandidate(candidate)) {
        continue;
      }

      if (candidate.kind === "career") {
        if (selectedCareerCount >= maxCareerLimit) {
          continue;
        }

        applyCandidate(candidate);
        selectedCareerCount += 1;
        continue;
      }

      applyCandidate(candidate);
    }

    return {
      commonGrouped,
      careerGrouped,
      selectedRows,
      selectedCareerRows,
    };
  }, [
    filledTestRows,
    effectiveIncludeCommonSubjects,
    effectiveIncludeRegularElectiveSubjects,
    includeCareerSelectionSubjects,
    includeSpecializedSubjects,
    includeKoreanHistoryInSocial,
    includeKoreanHistoryInSocialScience,
    includeKoreanHistoryInSocialWhenBestGroup,
    includeSecondForeignLanguageInEnglish,
    integratedSelectionMode,
    integratedTotalReflectionCount,
    integratedMaxCareerReflectionCount,
    integratedMaxPerSubjectReflectionCount,
    integratedKoreanEnglishMathReflectionCount,
    integratedKoreanMathReflectionCount,
    selectedCareerSubjectLabels,
    selectedCommonSubjectLabels,
    socialScienceSelectionMode,
    gradeScoreMap,
    applyConvertedScore,
    applyUnitWeight,
    effectiveCareerAchievementScores,
    subjectCalculationMode,
  ]);

  const selectedCommonRowsBySubject = useMemo(() => {
    if (subjectCalculationMode === "integrated") {
      return integratedSelectionResult.commonGrouped;
    }

    const grouped = createRowMap(commonSubjectKeys);
    const usedIndexes = new Set<number>();

    const limitTopRowsBySubject = (source: Record<string, TestScoreRow[]>) => {
      if (commonSelectionMode !== "top_n_across_selected_subjects") {
        return source;
      }

      const topCount = getReflectionCount(commonTopReflectionCount);
      const maxPerSubjectCount = getReflectionCount(
        commonMaxPerSubjectReflectionCount
      );

      if (topCount <= 0) {
        return createRowMap(commonSubjectKeys);
      }

      const limitedGrouped = createRowMap(commonSubjectKeys);
      const subjectCounts = new Map<string, number>();
      let selectedCount = 0;

      const rankedCandidates = commonSubjectKeys
        .flatMap((subjectLabel) =>
          (source[subjectLabel] ?? []).map((row) => ({ subjectLabel, row }))
        )
        .sort((a, b) => compareRowsForSelection(a.row, b.row));

      for (const candidate of rankedCandidates) {
        if (selectedCount >= topCount) break;

        const currentCount = subjectCounts.get(candidate.subjectLabel) ?? 0;
        if (maxPerSubjectCount > 0 && currentCount >= maxPerSubjectCount) {
          continue;
        }

        limitedGrouped[candidate.subjectLabel].push(candidate.row);
        subjectCounts.set(candidate.subjectLabel, currentCount + 1);
        selectedCount += 1;
      }

      return limitedGrouped;
    };

    const pickRows = (
      candidates: Array<{ row: TestScoreRow; index: number }>,
      useAllSubjects: boolean,
      reflectionCount: number
    ) => {
      if (commonSelectionMode === "top_n_across_selected_subjects") {
        return candidates;
      }

      return useAllSubjects ? candidates : candidates.slice(0, reflectionCount);
    };

    for (const subjectLabel of commonSubjectProcessingOrder) {
      const isSelected = commonSubjectSelections[subjectLabel] === true;

      if (!isSelected) continue;

      const useAllSubjects = commonUseAllSubjects[subjectLabel] === true;
      const reflectionCount = getReflectionCount(
        commonReflectionCounts[subjectLabel]
      );

      if (subjectLabel === "사회/과학") {
        if (socialScienceSelectionMode === "best_group") {
          const socialCandidates = commonTestRows
            .map((row, index) => ({ row, index }))
            .filter(({ row, index }) => {
              if (usedIndexes.has(index)) return false;
              if (isSocialRow(row)) return true;
              if (
                includeKoreanHistoryInSocialWhenBestGroup &&
                isKoreanHistoryRow(row)
              ) {
                return true;
              }
              return false;
            })
            .sort((a, b) => compareRowsForSelection(a.row, b.row));

          const scienceCandidates = commonTestRows
            .map((row, index) => ({ row, index }))
            .filter(
              ({ row, index }) => !usedIndexes.has(index) && isScienceRow(row)
            )
            .sort((a, b) => compareRowsForSelection(a.row, b.row));

          const pickedSocial = pickRows(
            socialCandidates,
            useAllSubjects,
            reflectionCount
          );
          const pickedScience = pickRows(
            scienceCandidates,
            useAllSubjects,
            reflectionCount
          );

          const socialAverage = calculateSubjectAverageForRows(
            pickedSocial.map((item) => item.row),
            gradeScoreMap,
            applyConvertedScore,
            applyUnitWeight,
            effectiveCareerAchievementScores,
            careerAchievementOptions
          );

          const scienceAverage = calculateSubjectAverageForRows(
            pickedScience.map((item) => item.row),
            gradeScoreMap,
            applyConvertedScore,
            applyUnitWeight,
            effectiveCareerAchievementScores,
            careerAchievementOptions
          );

          const finalPicked =
            socialAverage == null && scienceAverage == null
              ? []
              : socialAverage == null
              ? pickedScience
              : scienceAverage == null
              ? pickedSocial
              : socialAverage >= scienceAverage
              ? pickedSocial
              : pickedScience;

          for (const item of finalPicked) {
            usedIndexes.add(item.index);
            grouped[subjectLabel].push(item.row);
          }

          continue;
        }

        const combinedCandidates = commonTestRows
          .map((row, index) => ({ row, index }))
          .filter(
            ({ row, index }) =>
              !usedIndexes.has(index) &&
              matchesCommonSubjectGroup(row, subjectLabel, {
                includeSecondForeignLanguageInEnglish,
                includeKoreanHistoryInSocial,
                includeKoreanHistoryInSocialScience,
                socialScienceSelectionMode,
              })
          )
          .sort((a, b) => compareRowsForSelection(a.row, b.row));

        const pickedCombined = pickRows(
          combinedCandidates,
          useAllSubjects,
          reflectionCount
        );

        for (const item of pickedCombined) {
          usedIndexes.add(item.index);
          grouped[subjectLabel].push(item.row);
        }

        continue;
      }

      const candidates = commonTestRows
        .map((row, index) => ({ row, index }))
        .filter(
          ({ row, index }) =>
            !usedIndexes.has(index) &&
            matchesCommonSubjectGroup(row, subjectLabel, {
              includeSecondForeignLanguageInEnglish,
              includeKoreanHistoryInSocial,
              includeKoreanHistoryInSocialScience,
              socialScienceSelectionMode,
            })
        )
        .sort((a, b) => compareRowsForSelection(a.row, b.row));

      const pickedItems = pickRows(candidates, useAllSubjects, reflectionCount);

      for (const item of pickedItems) {
        usedIndexes.add(item.index);
        grouped[subjectLabel].push(item.row);
      }
    }

    return limitTopRowsBySubject(grouped);
  }, [
    applyConvertedScore,
    applyUnitWeight,
    effectiveCareerAchievementScores,
    commonMaxPerSubjectReflectionCount,
    commonReflectionCounts,
    commonSelectionMode,
    commonSubjectSelections,
    commonTestRows,
    commonUseAllSubjects,
    gradeScoreMap,
    includeKoreanHistoryInSocial,
    includeKoreanHistoryInSocialScience,
    includeKoreanHistoryInSocialWhenBestGroup,
    includeSecondForeignLanguageInEnglish,
    integratedSelectionResult.commonGrouped,
    socialScienceSelectionMode,
    subjectCalculationMode,
  ]);

  const selectedCareerRowsBySubject = useMemo(() => {
    if (subjectCalculationMode === "integrated") {
      return integratedSelectionResult.careerGrouped;
    }

    const grouped = createRowMap(careerSubjectKeys);
    const usedIndexes = new Set<number>();

    for (const subjectLabel of careerSubjectProcessingOrder) {
      const isSelected = careerSubjectSelections[subjectLabel] === true;

      if (!isSelected) continue;

      const useAllSubjects = careerUseAllSubjects[subjectLabel] === true;
      const reflectionCount = getReflectionCount(
        careerReflectionCounts[subjectLabel]
      );

      const candidates = careerTestRows
        .map((row, index) => ({ row, index }))
        .filter(
          ({ row, index }) =>
            !usedIndexes.has(index) &&
            matchesCareerSubjectGroup(row, subjectLabel)
        )
        .sort((a, b) => compareRowsForSelection(a.row, b.row));

      const pickedItems =
        careerSelectionMode === "top_n_across_selected_subjects"
          ? candidates
          : useAllSubjects
          ? candidates
          : candidates.slice(0, reflectionCount);

      for (const item of pickedItems) {
        usedIndexes.add(item.index);
        grouped[subjectLabel].push(item.row);
      }
    }

    return grouped;
  }, [
    careerReflectionCounts,
    careerSelectionMode,
    careerSubjectSelections,
    careerTestRows,
    careerUseAllSubjects,
    integratedSelectionResult.careerGrouped,
    subjectCalculationMode,
  ]);

  const selectedCommonRows = useMemo(() => {
    if (subjectCalculationMode === "integrated") {
      return integratedSelectionResult.selectedRows;
    }

    const allSelectedRows = commonSubjectKeys.flatMap(
      (subjectLabel) => selectedCommonRowsBySubject[subjectLabel] ?? []
    );

    if (commonSelectionMode === "top_n_across_selected_subjects") {
      const topCount = getReflectionCount(commonTopReflectionCount);

      if (topCount <= 0) {
        return [];
      }

      return [...allSelectedRows]
        .sort((a, b) => compareRowsForSelection(a, b))
        .slice(0, topCount);
    }

    return allSelectedRows;
  }, [
    commonMaxPerSubjectReflectionCount,
    commonSelectionMode,
    commonTopReflectionCount,
    integratedSelectionResult.selectedRows,
    selectedCommonRowsBySubject,
    subjectCalculationMode,
  ]);

  const effectiveSelectedCareerRowsBySubject = useMemo(() => {
    if (effectiveCareerSocialScienceSelectionMode !== "best_group") {
      return subjectCalculationMode === "integrated"
        ? integratedSelectionResult.careerGrouped
        : selectedCareerRowsBySubject;
    }

    return resolveCareerRowsByBestGroup(
      subjectCalculationMode === "integrated"
        ? integratedSelectionResult.careerGrouped
        : selectedCareerRowsBySubject,
      {
        selectedCareerSubjectLabels,
        gradeScoreMap,
        applyConvertedScore,
        applyUnitWeight,
        careerAchievementScores: effectiveCareerAchievementScores,
        careerAchievementOptions,
      }
    );
  }, [
    effectiveCareerSocialScienceSelectionMode,
    subjectCalculationMode,
    integratedSelectionResult.careerGrouped,
    selectedCareerRowsBySubject,
    selectedCareerSubjectLabels,
    gradeScoreMap,
    applyConvertedScore,
    applyUnitWeight,
    effectiveCareerAchievementScores,
  ]);

  const selectedCareerRows = useMemo(() => {
    const allSelectedRows = careerSubjectKeys.flatMap(
      (subjectLabel) => effectiveSelectedCareerRowsBySubject[subjectLabel] ?? []
    );

    if (
      subjectCalculationMode !== "integrated" &&
      careerSelectionMode === "top_n_across_selected_subjects"
    ) {
      const topCount = getReflectionCount(careerTopReflectionCount);

      if (topCount <= 0) {
        return [];
      }

      return [...allSelectedRows]
        .sort((a, b) => compareRowsForSelection(a, b))
        .slice(0, topCount);
    }

    return allSelectedRows;
  }, [
    careerSelectionMode,
    careerTopReflectionCount,
    effectiveSelectedCareerRowsBySubject,
    subjectCalculationMode,
  ]);

  const commonScoreStats = useMemo(() => {
    let scoreSum = 0;
    let subjectCount = 0;
    let unitSum = 0;
    let scoreUnitSum = 0;

    for (const row of selectedCommonRows) {
      const baseValue = getResolvedSubjectBaseValue(
        row,
        gradeScoreMap,
        applyConvertedScore,
        effectiveCareerAchievementScores,
        careerAchievementOptions
      );

      if (baseValue == null) continue;

      const credit = Math.max(parseNumber(row.credits) ?? 0, 0);

      scoreSum += baseValue;
      subjectCount += 1;

      if (credit > 0) {
        unitSum += credit;
        scoreUnitSum += baseValue * credit;
      }
    }

    const subjectAverageEntries = commonSubjectKeys
      .map((subjectLabel, index) => {
        const subjectRows = selectedCommonRowsBySubject[subjectLabel] ?? [];

        if (subjectRows.length === 0) {
          return null;
        }

        const simpleAverage = calculateSubjectAverageForRows(
          subjectRows,
          gradeScoreMap,
          applyConvertedScore,
          false,
          effectiveCareerAchievementScores,
          careerAchievementOptions
        );

        const creditAverage = calculateSubjectAverageForRows(
          subjectRows,
          gradeScoreMap,
          applyConvertedScore,
          true,
          effectiveCareerAchievementScores,
          careerAchievementOptions
        );

        if (simpleAverage == null && creditAverage == null) {
          return null;
        }

        return {
          subjectLabel,
          order: index,
          simpleAverage,
          creditAverage,
        };
      })
      .filter(
        (
          entry
        ): entry is {
          subjectLabel: string;
          order: number;
          simpleAverage: number | null;
          creditAverage: number | null;
        } => entry != null
      );

    let weightedSubjectSumBySubject = 0;
    let weightedUnitSubjectSumBySubject = 0;

    for (const entry of subjectAverageEntries) {
      const weightFactor = getPercentWeight(commonWeights[entry.subjectLabel]);

      if (entry.simpleAverage != null) {
        weightedSubjectSumBySubject += entry.simpleAverage * weightFactor;
      }

      if (entry.creditAverage != null) {
        weightedUnitSubjectSumBySubject += entry.creditAverage * weightFactor;
      }
    }

    const rankWeightedSubjectSum = [...subjectAverageEntries]
      .filter(
        (
          entry
        ): entry is {
          subjectLabel: string;
          order: number;
          simpleAverage: number;
          creditAverage: number | null;
        } => entry.simpleAverage != null
      )
      .sort(
        (left, right) =>
          right.simpleAverage - left.simpleAverage || left.order - right.order
      )
      .reduce((sum, entry, index) => {
        const weightFactor = getPercentWeight(commonRankWeights[String(index + 1)]);
        return sum + entry.simpleAverage * weightFactor;
      }, 0);

    const rankWeightedUnitSubjectSum = [...subjectAverageEntries]
      .filter(
        (
          entry
        ): entry is {
          subjectLabel: string;
          order: number;
          simpleAverage: number | null;
          creditAverage: number;
        } => entry.creditAverage != null
      )
      .sort(
        (left, right) =>
          right.creditAverage - left.creditAverage || left.order - right.order
      )
      .reduce((sum, entry, index) => {
        const weightFactor = getPercentWeight(commonRankWeights[String(index + 1)]);
        return sum + entry.creditAverage * weightFactor;
      }, 0);

    return {
      scoreSum,
      subjectCount,
      unitSum,
      scoreUnitSum,
      weightedSubjectSum:
        commonWeightMode === "by_rank"
          ? rankWeightedSubjectSum
          : weightedSubjectSumBySubject,
      weightedUnitSubjectSum:
        commonWeightMode === "by_rank"
          ? rankWeightedUnitSubjectSum
          : weightedUnitSubjectSumBySubject,
      simpleAverage: subjectCount > 0 ? scoreSum / subjectCount : 0,
      unitAverage: unitSum > 0 ? scoreUnitSum / unitSum : 0,
    };
  }, [
    applyConvertedScore,
    commonRankWeights,
    commonWeightMode,
    commonWeights,
    effectiveCareerAchievementScores,
    gradeScoreMap,
    selectedCommonRows,
    selectedCommonRowsBySubject,
  ]);

  const commonAutoFormulaSummary = useMemo(() => {
    if (!includeCommonGeneralSubjects) {
      return "공통/일반선택 반영 OFF";
    }

    const maxPerSubjectCount = getReflectionCount(
      commonMaxPerSubjectReflectionCount
    );

    return `공통교과 ${
      includeCommonSubjects ? "포함" : "제외"
    } / 일반선택 ${
      includeRegularElectiveSubjects ? "포함" : "제외"
    } / 선발 방식 ${
      commonSelectionMode === "top_n_across_selected_subjects"
        ? `선택 교과 전체 중 상위 ${getReflectionCount(commonTopReflectionCount)}과목${
            maxPerSubjectCount > 0
              ? ` / 한 교과당 최대 ${maxPerSubjectCount}과목`
              : ""
          }`
        : "교과별 반영 과목 수"
    } / 학점반영 ${applyUnitWeight ? "ON" : "OFF"} / 가중치 적용 ${
      applyCommonWeight
        ? commonWeightMode === "by_rank"
          ? "ON / 우수 성적 교과순"
          : "ON / 교과별 직접 입력"
        : "OFF"
    }`;
  }, [
    applyCommonWeight,
    applyUnitWeight,
    commonMaxPerSubjectReflectionCount,
    commonSelectionMode,
    commonTopReflectionCount,
    commonWeightMode,
    includeCommonGeneralSubjects,
    includeCommonSubjects,
    includeRegularElectiveSubjects,
  ]);

  const commonAutoFormulaBody = useMemo(() => {
    if (!applyConvertedScore) {
      if (!applyUnitWeight && !applyCommonWeight) {
        return "(반영 과목별 등급 합) / (반영 과목 수)";
      }
      if (applyUnitWeight && !applyCommonWeight) {
        return "(반영 과목별 (등급 × 학점) 합) / (반영 과목별 학점 합)";
      }
      if (!applyUnitWeight && applyCommonWeight) {
        return commonWeightMode === "by_rank"
          ? "우수 성적 교과순 가중 평균등급 합계"
          : "교과별 가중 평균등급 합계";
      }
      return commonWeightMode === "by_rank"
        ? "우수 성적 교과순 학점 가중 평균등급 합계"
        : "교과별 학점 가중 평균등급 합계";
    }

    if (!applyUnitWeight && !applyCommonWeight) {
      return "(반영 과목별 환산점수 합) / (반영 과목 수)";
    }
    if (applyUnitWeight && !applyCommonWeight) {
      return "(반영 과목별 (환산점수 × 학점) 합) / (반영 과목별 학점 합)";
    }
    if (!applyUnitWeight && applyCommonWeight) {
      return commonWeightMode === "by_rank"
        ? "우수 성적 교과순 가중 평균 환산점수 합계"
        : "교과별 가중 평균 환산점수 합계";
    }
    return commonWeightMode === "by_rank"
      ? "우수 성적 교과순 학점 가중 평균 환산점수 합계"
      : "교과별 학점 가중 평균 환산점수 합계";
  }, [
    applyCommonWeight,
    applyConvertedScore,
    applyUnitWeight,
    commonWeightMode,
  ]);

  useEffect(() => {
    if (!applyCustomCommonFormula) return;
    if (normalizeText(commonCustomFormulaBody)) return;
    setCommonCustomFormulaBody(commonAutoFormulaBody);
  }, [
    applyCustomCommonFormula,
    commonAutoFormulaBody,
    commonCustomFormulaBody,
  ]);

  const defaultCommonScore = useMemo(() => {
    if (selectedCommonRows.length === 0) {
      return 0;
    }

    if (!applyCommonWeight) {
      return applyUnitWeight
        ? commonScoreStats.unitAverage
        : commonScoreStats.simpleAverage;
    }

    return applyUnitWeight
      ? commonScoreStats.weightedUnitSubjectSum
      : commonScoreStats.weightedSubjectSum;
  }, [
    applyCommonWeight,
    applyUnitWeight,
    commonScoreStats,
    selectedCommonRows.length,
  ]);

  useEffect(() => {
    if (!isAutoCareerAchievementGradeMode) {
      return;
    }

    if (normalizeText(careerAchievementFormulaBody)) {
      return;
    }

    setCareerAchievementFormulaBody(DEFAULT_CAREER_ACHIEVEMENT_AUTO_FORMULA_BODY);
  }, [
    careerAchievementFormulaBody,
    isAutoCareerAchievementGradeMode,
  ]);

  const customCommonFormulaScore = useMemo(() => {
    if (!applyCustomCommonFormula) {
      return null;
    }

    return evaluateCommonCustomFormula(commonCustomFormulaBody, {
      defaultCommonScore,
      scoreSum: commonScoreStats.scoreSum,
      subjectCount: commonScoreStats.subjectCount,
      unitSum: commonScoreStats.unitSum,
      scoreUnitSum: commonScoreStats.scoreUnitSum,
      weightedSubjectSum: commonScoreStats.weightedSubjectSum,
      weightedUnitSubjectSum: commonScoreStats.weightedUnitSubjectSum,
    });
  }, [
    applyCustomCommonFormula,
    commonCustomFormulaBody,
    commonScoreStats,
    defaultCommonScore,
  ]);

  const isCommonCustomFormulaValid =
    !applyCustomCommonFormula || customCommonFormulaScore !== null;

  const commonScore = useMemo(() => {
    if (
      subjectCalculationMode !== "integrated" &&
      !includeCommonGeneralSubjects
    ) {
      return 0;
    }

    if (!applyCustomCommonFormula) {
      return defaultCommonScore;
    }

    if (customCommonFormulaScore == null) {
      return defaultCommonScore;
    }

    return customCommonFormulaScore;
  }, [
    applyCustomCommonFormula,
    customCommonFormulaScore,
    defaultCommonScore,
    includeCommonGeneralSubjects,
    subjectCalculationMode,
  ]);

const careerScore = useMemo(() => {
  const effectiveIncludeCareerSubjects =
    includeCareerSelectionSubjects || includeSpecializedSubjects;

  if (!effectiveIncludeCareerSubjects) {
    return 0;
  }

  if (
    careerMissingSubjectScoreAsZero &&
    subjectCalculationMode !== "integrated"
  ) {
    if (careerSelectionMode === "top_n_across_selected_subjects") {
      const requiredCount = getReflectionCount(careerTopReflectionCount);

      if (requiredCount <= 0) {
        return 0;
      }

      const totalScoreSum = selectedCareerRows.reduce((sum, row) => {
        const achievementScore = getCareerAchievementScore(
          row,
          effectiveCareerAchievementScores,
          careerAchievementOptions
        );

        if (
          achievementScore == null ||
          !Number.isFinite(achievementScore) ||
          achievementScore <= 0
        ) {
          return sum;
        }

        return sum + achievementScore;
      }, 0);

      return totalScoreSum / requiredCount;
    }

    let totalScoreSum = 0;
    let totalDenominator = 0;

    for (const subjectLabel of careerSubjectKeys) {
      if (careerSubjectSelections[subjectLabel] !== true) {
        continue;
      }

      const subjectRows =
        effectiveSelectedCareerRowsBySubject[subjectLabel] ?? [];
      const useAllSubjects = careerUseAllSubjects[subjectLabel] === true;
      const reflectionCount = getReflectionCount(
        careerReflectionCounts[subjectLabel]
      );
      const denominator = useAllSubjects
        ? subjectRows.length
        : Math.max(reflectionCount, subjectRows.length);

      if (denominator <= 0) {
        continue;
      }

      const subjectScoreSum = subjectRows.reduce((sum, row) => {
        const achievementScore = getCareerAchievementScore(
          row,
          effectiveCareerAchievementScores,
          careerAchievementOptions
        );

        if (
          achievementScore == null ||
          !Number.isFinite(achievementScore) ||
          achievementScore <= 0
        ) {
          return sum;
        }

        return sum + achievementScore;
      }, 0);

      totalScoreSum += subjectScoreSum;
      totalDenominator += denominator;
    }

    if (totalDenominator <= 0) {
      return 0;
    }

    return totalScoreSum / totalDenominator;
  }

  const sourceRows = selectedCareerRows;

  if (!sourceRows.length) {
    return 0;
  }

  const resolvedRows = sourceRows
    .map((row) => {
      const achievementScore = getCareerAchievementScore(
        row,
        effectiveCareerAchievementScores,
        careerAchievementOptions
      );

      const rawCredit = getCreditWeight(row);
      const credit =
        rawCredit != null && Number.isFinite(rawCredit)
          ? Math.max(0, rawCredit)
          : 0;

      return {
        achievementScore,
        credit,
      };
    })
    .filter(
      (
        item
      ): item is {
        achievementScore: number;
        credit: number;
      } =>
        item.achievementScore != null &&
        Number.isFinite(item.achievementScore) &&
        item.achievementScore > 0
    );

  if (!resolvedRows.length) {
    return 0;
  }

  const simpleAverageCareerScore =
    resolvedRows.reduce((sum, item) => sum + item.achievementScore, 0) /
    resolvedRows.length;

  const totalCredits = resolvedRows.reduce(
    (sum, item) => sum + item.credit,
    0
  );

  const weightedCareerScore =
    totalCredits > 0
      ? resolvedRows.reduce(
          (sum, item) => sum + item.achievementScore * item.credit,
          0
        ) / totalCredits
      : null;

  // OFF: 실제 점수가 있는 과목만 반영
  // ON : 부족한 과목 수만큼 0점을 채워 반영 과목 수 기준 평균 계산
  if (applyUnitWeight && weightedCareerScore != null) {
    return weightedCareerScore;
  }

  return simpleAverageCareerScore;
}, [
  includeCareerSelectionSubjects,
  includeSpecializedSubjects,
  careerMissingSubjectScoreAsZero,
  careerSelectionMode,
  careerTopReflectionCount,
  subjectCalculationMode,
  careerReflectionCounts,
  careerSubjectSelections,
  careerUseAllSubjects,
  selectedCareerRows,
  effectiveSelectedCareerRowsBySubject,
  effectiveCareerAchievementScores,
  applyUnitWeight,
]);

const effectiveAttendanceAbsenceDays = useMemo(() => {
  const rawAbsence = parseNumber(testAttendance?.absenceDays ?? "");
  const rawLateness = parseNumber(testAttendance?.lateness ?? "");
  const rawEarlyLeave = parseNumber(testAttendance?.earlyLeave ?? "");
  const rawOuting = parseNumber(testAttendance?.outing ?? "");

  const hasAnyAttendanceValue = [
    rawAbsence,
    rawLateness,
    rawEarlyLeave,
    rawOuting,
  ].some((value) => value != null && Number.isFinite(value));

  if (!hasAnyAttendanceValue) {
    return null;
  }

  const absence = rawAbsence ?? 0;
  const lateness = rawLateness ?? 0;
  const earlyLeave = rawEarlyLeave ?? 0;
  const outing = rawOuting ?? 0;

  return absence + (lateness + earlyLeave + outing) / 3;
}, [testAttendance]);

const attendanceScore = useMemo(() => {
  if (!includeAttendance) {
    return 0;
  }

  const baseScore = getAttendanceBaseScore(
    effectiveAttendanceAbsenceDays,
    attendanceRows
  );

  if (baseScore == null) {
    return 0;
  }

  return baseScore;
}, [attendanceRows, effectiveAttendanceAbsenceDays, includeAttendance]);
  const integratedSelectionDescription = useMemo(() => {
    return buildIntegratedSelectionDescription({
      subjectCalculationMode,
      includeCommonGeneralSubjects,
      integratedSelectionMode,
      integratedTotalReflectionCount,
      integratedMaxCareerReflectionCount,
      integratedMaxPerSubjectReflectionCount,
      integratedKoreanEnglishMathReflectionCount,
      integratedKoreanMathReflectionCount,
    });
  }, [
    includeCommonGeneralSubjects,
    integratedKoreanEnglishMathReflectionCount,
    integratedKoreanMathReflectionCount,
    integratedMaxCareerReflectionCount,
    integratedMaxPerSubjectReflectionCount,
    integratedSelectionMode,
    integratedTotalReflectionCount,
    subjectCalculationMode,
  ]);

  const reflectedCreditSum = useMemo(() => {
    const allReflectedRows = [...selectedCommonRows, ...selectedCareerRows];

    return allReflectedRows.reduce((sum, row) => {
      const baseValue = getResolvedSubjectBaseValue(
        row,
        gradeScoreMap,
        applyConvertedScore,
        effectiveCareerAchievementScores,
        careerAchievementOptions
      );

      if (baseValue == null) {
        return sum;
      }

      const credit = getCreditWeight(row);
      if (credit == null) {
        return sum;
      }

      return sum + credit;
    }, 0);
  }, [
    selectedCommonRows,
    selectedCareerRows,
    gradeScoreMap,
    applyConvertedScore,
    effectiveCareerAchievementScores,
    careerAchievementOptions,
  ]);

  const integratedAverageScore = useMemo(() => {
    return calculateSubjectAverageForRows(
      [...selectedCommonRows, ...selectedCareerRows],
      gradeScoreMap,
      applyConvertedScore,
      applyUnitWeight,
      effectiveCareerAchievementScores,
      careerAchievementOptions
    );
  }, [
    selectedCommonRows,
    selectedCareerRows,
    gradeScoreMap,
    applyConvertedScore,
    applyUnitWeight,
    effectiveCareerAchievementScores,
    careerAchievementOptions,
  ]);

  const effectiveScoreTableBinding = useMemo(
    () => ({
      ...normalizeScoreTableBinding(scoreTableBinding),
      sourceMetric: getDefaultScoreTableSourceMetric(subjectCalculationMode),
    }),
    [scoreTableBinding, subjectCalculationMode]
  );

  const mappedScoreTableResult = useMemo(
    () =>
      resolveScoreTableMappedResult({
        subjectCalculationMode,
        integratedAverageScore,
        commonScore,
        scoreTableBinding: effectiveScoreTableBinding,
        scoreTableRows,
      }),
    [
      subjectCalculationMode,
      integratedAverageScore,
      commonScore,
      effectiveScoreTableBinding,
      scoreTableRows,
    ]
  );

  const scoreTableAdjustedCommonScore = useMemo(
    () =>
      subjectCalculationMode === "separate_weighted" && mappedScoreTableResult
        ? mappedScoreTableResult.finalScore
        : commonScore,
    [commonScore, mappedScoreTableResult, subjectCalculationMode]
  );

  const customFormulaScore = useMemo(() => {
    return evaluateFinalFormula(formulaBody, {
      commonScore: scoreTableAdjustedCommonScore,
      careerScore,
      attendanceScore,
      creditSum: reflectedCreditSum,
    });
  }, [
    attendanceScore,
    careerScore,
    formulaBody,
    reflectedCreditSum,
    scoreTableAdjustedCommonScore,
  ]);

  const finalScore = useMemo(() => {
    if (subjectCalculationMode === "integrated" && mappedScoreTableResult) {
      return mappedScoreTableResult.finalScore;
    }

    if (customFormulaScore == null) {
      return scoreTableAdjustedCommonScore + careerScore + attendanceScore;
    }

    return customFormulaScore;
  }, [
    attendanceScore,
    careerScore,
    customFormulaScore,
    mappedScoreTableResult,
    scoreTableAdjustedCommonScore,
    subjectCalculationMode,
  ]);

  const isFormulaValid = customFormulaScore !== null;

  const commonScoreLabel =
    subjectCalculationMode === "integrated"
      ? "통합 교과 반영점수"
      : "공통/일반선택 반영점수";

  const commonScoreHelper = useMemo(() => {
    if (
      subjectCalculationMode !== "integrated" &&
      !includeCommonGeneralSubjects
    ) {
      return "분리 합산형 / 공통·일반선택 미반영";
    }

    const commonMaxPerSubjectCount = getReflectionCount(
      commonMaxPerSubjectReflectionCount
    );

    const selectionModeSummary =
      subjectCalculationMode === "integrated"
        ? `통합 선발형 / ${integratedSelectionModeLabel}`
        : commonSelectionMode === "top_n_across_selected_subjects"
        ? `분리 합산형 / 선택 교과 전체 중 상위 ${getReflectionCount(
            commonTopReflectionCount
          )}과목 반영${
            commonMaxPerSubjectCount > 0
              ? ` / 한 교과당 최대 ${commonMaxPerSubjectCount}과목`
              : ""
          }`
        : "분리 합산형";

    const modeSummary = `${selectionModeSummary} / ${commonAutoFormulaSummary} / ${
      applyConvertedScore ? "환산점수표 적용" : "등급 직접 반영"
    }`;

    const scoreTableSummary =
      subjectCalculationMode === "separate_weighted" && mappedScoreTableResult
        ? ` / 점수표 구간 매핑 적용 (${formatScore(
            mappedScoreTableResult.sourceScore
          )} → ${formatScore(mappedScoreTableResult.finalScore)}, ${effectiveScoreTableBinding.baseColumn.replace(
            "SCORE_",
            ""
          )}점 열)`
        : "";

    if (applyCustomCommonFormula) {
      return `${modeSummary} / 직접 입력 계산식 적용${scoreTableSummary}`;
    }

    return `${modeSummary} / ${commonAutoFormulaBody}${scoreTableSummary}`;
  }, [
    applyConvertedScore,
    applyCustomCommonFormula,
    commonAutoFormulaBody,
    commonAutoFormulaSummary,
    commonMaxPerSubjectReflectionCount,
    commonSelectionMode,
    commonTopReflectionCount,
    effectiveScoreTableBinding,
    includeCommonGeneralSubjects,
    integratedSelectionModeLabel,
    mappedScoreTableResult,
    subjectCalculationMode,
  ]);

  const cardScoreSummary = useMemo<CalculatedSummarySnapshot>(
    () => ({
      commonScore: formatScore(scoreTableAdjustedCommonScore),
      careerContributionScore: formatScore(careerScore),
      attendanceScore: formatScore(attendanceScore),
      finalScore: formatScore(finalScore),
    }),
    [attendanceScore, careerScore, finalScore, scoreTableAdjustedCommonScore]
  );

  const conversionScoreSummary: ConversionSummaryItem[] = useMemo(
    () => [
      {
        label: commonScoreLabel,
        value: cardScoreSummary.commonScore,
        tone: "slate",
        helper:
          subjectCalculationMode === "integrated"
            ? `${commonScoreHelper} / ${integratedSelectionDescription}`
            : commonScoreHelper,
      },
      {
        label: "진로선택/전문교과 반영점수",
        value: cardScoreSummary.careerContributionScore,
        tone: "slate",
        helper:
          subjectCalculationMode === "integrated"
            ? applyUnitWeight
              ? "통합 선발형에서는 진로선택/전문교과 점수가 통합 교과 반영점수에 포함되며, 현재 값은 참고용 학점가중평균(Σ(성취도 환산점수 × 학점) ÷ Σ(학점))입니다."
              : "통합 선발형에서는 진로선택/전문교과 점수가 통합 교과 반영점수에 포함되며, 현재 값은 참고용 단순평균입니다."
            : hasActiveCareerSelection
            ? careerSelectionMode === "top_n_across_selected_subjects"
              ? careerMissingSubjectScoreAsZero
                ? `분리 합산형에서 선택 교과 전체 후보 중 상위 ${getReflectionCount(
                    careerTopReflectionCount
                  )}과목을 선발하고, 부족한 과목 수는 0점으로 채워 평균합니다.`
                : `분리 합산형에서 선택 교과 전체 후보 중 상위 ${getReflectionCount(
                    careerTopReflectionCount
                  )}과목만 반영합니다.`
              : careerMissingSubjectScoreAsZero
              ? "분리 합산형에서 부족한 과목 수만큼 0점을 채우고, 설정한 반영 과목 수 기준 평균으로 계산합니다."
              : applyUnitWeight
              ? "분리 합산형에서 Σ(성취도 환산점수 × 학점) ÷ Σ(학점) 방식으로 계산합니다."
              : "분리 합산형에서 반영 과목별 성취도 환산점수 단순평균으로 계산합니다."
            : "계산 제외",
      },
      {
        label: "출결 반영점수",
        value: cardScoreSummary.attendanceScore,
        tone: "slate",
        helper: includeAttendance
          ? "출결 반영 설정의 반영 점수를 그대로 표시 / 최종 반영은 환산 계산식 입력에서 계산"
          : "출결 반영 OFF",
      },
      {
        label: "최종 환산 점수",
        value: cardScoreSummary.finalScore,
        tone: "blue",
        helper: mappedScoreTableResult
          ? subjectCalculationMode === "integrated"
            ? `점수표 구간 매핑값 적용 / 통합 평균 ${formatScore(
                mappedScoreTableResult.sourceScore
              )} / ${effectiveScoreTableBinding.baseColumn.replace(
                "SCORE_",
                ""
              )}점 열 반영`
            : `점수표 반영 공통/일반선택 점수를 계산식에 적용 / 기준 점수 ${formatScore(
                mappedScoreTableResult.sourceScore
              )} / ${effectiveScoreTableBinding.baseColumn.replace(
                "SCORE_",
                ""
              )}점 열 반영`
          : isFormulaValid
          ? "계산식 상세 기준 최종 계산"
          : "계산식 상세 형식 오류로 기본 합산값 적용",
      },
    ],
    [
      attendanceScore,
      careerScore,
      commonScore,
      commonScoreHelper,
      commonScoreLabel,
      finalScore,
      hasActiveCareerSelection,
      applyUnitWeight,
      careerMissingSubjectScoreAsZero,
      mappedScoreTableResult,
      effectiveScoreTableBinding,
      careerSelectionMode,
      careerTopReflectionCount,
      includeAttendance,
      integratedSelectionDescription,
      isFormulaValid,
      subjectCalculationMode,
    ]
  );

  const testDataStatusTone =
    testSetId && filledTestRows.length > 0 ? "emerald" : "slate";

  const targetStatusTone = loadingAdmissionTargets
    ? "slate"
    : admissionTargetCatalogRows.length > 0
    ? "emerald"
    : "rose";
  function replaceEditUrl(ruleId: string, nextTargetValues: TargetValues) {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    params.set("mode", "edit");
    params.set("ruleId", ruleId);
    params.set("region", nextTargetValues.region || "");
    params.set("university", nextTargetValues.university || "");
    params.set("admissionType", nextTargetValues.admissionType || "");
    params.set("admissionName", nextTargetValues.admissionName || "");
    params.set("track", nextTargetValues.track || "");

    if (nextTargetValues.collegeName) {
      params.set("collegeName", nextTargetValues.collegeName);
    } else {
      params.delete("collegeName");
    }

    if (nextTargetValues.recruitmentUnit) {
      params.set("recruitmentUnit", nextTargetValues.recruitmentUnit);
    } else {
      params.delete("recruitmentUnit");
    }

    window.history.replaceState(
      null,
      "",
      `/admin/university-conversion?${params.toString()}`
    );
  }

  function syncActivatedRuleFromServer(
    ruleId: string,
    nextTargetValues?: TargetValues | null
  ) {
    const resolvedTargetValues = nextTargetValues ?? targetValues;

    setSyncingActivatedRuleId(ruleId);
    setLoadingRuleDetail(true);
    setRuleDetailMessage("활성화 이후 서버 저장본을 다시 불러오는 중입니다.");
    setSaveMessage({
      type: "success",
      text: "활성화 완료. 서버 저장본으로 폼을 다시 불러오는 중입니다.",
    });
    setTargetValues({
      region: resolvedTargetValues.region,
      university: resolvedTargetValues.university,
      admissionType: resolvedTargetValues.admissionType,
      admissionName: resolvedTargetValues.admissionName,
      track: resolvedTargetValues.track,
      collegeName: resolvedTargetValues.collegeName,
      recruitmentUnit: resolvedTargetValues.recruitmentUnit,
    });
    setIsEditMode(true);
    setEditingRuleId(ruleId);
    replaceEditUrl(ruleId, resolvedTargetValues);
    setRuleDetailReloadToken((prev) => prev + 1);
  }

  function buildSavePayload(action: SaveAction): SaveUniversityConversionPayload {
    const normalizedCommonSubjectPayload = normalizeCommonSubjectPayload();
    const normalizedCareerSubjectPayload = normalizeCareerSubjectPayload();

    return {
      mode: isEditMode ? "edit" : "create",
      action,
      ruleId: isEditMode ? editingRuleId || null : null,
      targetValues: {
        region: targetValues.region,
        university: targetValues.university,
        admissionType: targetValues.admissionType,
        admissionName: targetValues.admissionName,
        track: targetValues.track,
        collegeName: targetValues.collegeName,
        recruitmentUnit: targetValues.recruitmentUnit,
      },
      subjectCalculationMode,
      integratedSelectionMode,
      integratedTotalReflectionCount: integratedTotalReflectionCount.trim(),
      integratedMaxCareerReflectionCount:
        integratedMaxCareerReflectionCount.trim(),
      integratedMaxPerSubjectReflectionCount:
        integratedMaxPerSubjectReflectionCount.trim(),
      integratedKoreanEnglishMathReflectionCount:
        integratedKoreanEnglishMathReflectionCount.trim(),
      integratedKoreanMathReflectionCount:
        integratedKoreanMathReflectionCount.trim(),
      ...normalizedCommonSubjectPayload,
      commonWeightMode,
      commonRankWeights: normalizeCommonRankWeights(commonRankWeights),
      commonSelectionMode,
      commonTopReflectionCount:
        commonSelectionMode === "top_n_across_selected_subjects"
          ? commonTopReflectionCount.trim()
          : "",
      commonMaxPerSubjectReflectionCount:
        commonSelectionMode === "top_n_across_selected_subjects"
          ? commonMaxPerSubjectReflectionCount.trim()
          : "",
      gradeScoreMap: Object.fromEntries(
        Object.entries(gradeScoreMap).map(([grade, score]) => [
          String(grade),
          score,
        ])
      ) as Record<string, string>,
      ...normalizedCareerSubjectPayload,
      careerSelectionMode,
      careerTopReflectionCount: careerTopReflectionCount.trim(),
      careerAchievementScores: { ...resolvedCareerAchievementGradeInputs },
      careerAchievementFormulaName,
      careerAchievementFormulaBody,
      careerAchievementScoreMode,
      careerAchievementAutoGradeMode,
      careerAchievementAutoGradeRatios: { ...careerAchievementAutoGradeRatios },
      achievementRatioScoreRows: achievementRatioScoreRows.map((row) => ({
        grade: row.grade,
        ratio: row.ratio,
        score: row.score,
      })),
      attendanceRows: attendanceRows.map((row) => ({
        id: row.id,
        labelType: row.labelType,
        label: row.label ?? "",
        upper: row.upper ?? "",
        lower: row.lower ?? "",
        score: row.score,
      })),
      formulaName,
      formulaBody,
      formulaMemo,
      scoreTableBinding: effectiveScoreTableBinding,
      scoreTableRows: normalizeScoreTableRows(scoreTableRows),
      scoreTablePayloadProvided: true,
      applyCustomCommonFormula,
      commonCustomFormulaBody,
      socialScienceSelectionMode,
      careerSocialScienceSelectionMode: effectiveCareerSocialScienceSelectionMode,
      includeSecondForeignLanguageInEnglish,
      includeKoreanHistoryInSocial,
      includeKoreanHistoryInSocialScience,
      includeKoreanHistoryInSocialWhenBestGroup,
      switches: {
        applyUnitWeight,
        applyCommonWeight,
        applyConvertedScore,
        includeCommonGeneralSubjects,
        includeCommonSubjects,
        includeRegularElectiveSubjects,
        includeCareerSubjects: hasActiveCareerSelection,
        includeCareerSelectionSubjects,
        includeSpecializedSubjects,
        applyCareerBonus: false,
        includeAttendance,
        careerMissingSubjectScoreAsZero,
      },
      testScoreLink: {
        testSetId,
        testSetName,
        rowCount: filledTestRows.length,
        attendanceIncluded: !!testAttendance,
      },
      calculatedSummary: {
        commonScore: formatScore(scoreTableAdjustedCommonScore),
        careerContributionScore: formatScore(careerScore),
        attendanceScore: formatScore(attendanceScore),
        finalScore: formatScore(finalScore),
      },
    };
  }

  async function handleApplyAllActiveRules() {
    if (isSaving || isApplyingActiveRules) return;

    if (typeof window !== "undefined") {
      const confirmed = window.confirm(
        "현재 활성화된 모든 대학별 환산규칙을 전체 학생에게 일괄 적용합니다. 기존 저장 점수는 규칙 기준으로 다시 계산되며, 더 이상 유효하지 않은 점수는 정리됩니다. 계속할까요?"
      );

      if (!confirmed) {
        return;
      }
    }

    setIsApplyingActiveRules(true);
    setSaveMessage(null);

    try {
      const response = await fetch("/api/admin/university-conversion", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          command: "apply_active_rules_to_all_students",
        }),
      });

      const json = (await response.json()) as BulkApplyActiveRulesResponse;

      if (!response.ok || !json.success) {
        throw new Error(json.message || "활성규칙 일괄 적용에 실패했습니다.");
      }

      setSaveMessage({
        type: "success",
        text:
          json.message ||
          "활성규칙 일괄 적용이 완료되었습니다.",
      });
    } catch (error) {
      setSaveMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "활성규칙 일괄 적용 중 오류가 발생했습니다.",
      });
    } finally {
      setIsApplyingActiveRules(false);
    }
  }

  async function handleSave(action: SaveAction) {
    if (isSaving) return;

    if ((action === "review" || action === "activate") && !requiredTargetReady) {
      setSaveMessage({
        type: "error",
        text: "지역, 대학, 전형유형 필수값을 먼저 선택해 주세요.",
      });
      return;
    }

    if (subjectCalculationMode === "integrated") {
      const integratedSelectionValidationMessage =
        getIntegratedCountLimitValidationMessage({
          integratedSelectionMode,
          integratedTotalReflectionCount,
          integratedMaxCareerReflectionCount,
          integratedMaxPerSubjectReflectionCount,
          integratedKoreanEnglishMathReflectionCount,
          integratedKoreanMathReflectionCount,
          integratedSelectedCommonSubjectLabelCount,
        });

      if (integratedSelectionValidationMessage) {
        setSaveMessage({
          type: "error",
          text: integratedSelectionValidationMessage,
        });
        return;
      }
    }

    if (applyCustomCommonFormula && !isCommonCustomFormulaValid) {
      setSaveMessage({
        type: "error",
        text: "공통/일반선택과목 계산식 상세 형식을 확인해 주세요. 지원 항목과 사칙연산만 사용할 수 있습니다.",
      });
      return;
    }

    if (!isFormulaValid) {
      setSaveMessage({
        type: "error",
        text: "환산 계산식 형식을 확인해 주세요. 통합 교과 반영점수, 통합 반영점수, 공통/일반선택 반영점수, 공통교과 반영점수, 진로선택/전문교과 반영점수, 진로선택 반영점수, 전문교과 반영점수, 출결 반영점수, 이수학점 합(= 반영 교과의 이수단위 합)을 일반 표기 또는 {토큰} 표기로 사용할 수 있습니다.",
      });
      return;
    }

    if (action === "review" || action === "activate") {
      const commonSubjectError = validateCommonSubjectInputs();

      if (commonSubjectError) {
        setSaveMessage({
          type: "error",
          text: commonSubjectError,
        });
        return;
      }

      const careerGroupError = validateCareerGroupInputs();

      if (careerGroupError) {
        setSaveMessage({
          type: "error",
          text: careerGroupError,
        });
        return;
      }
    }

    if (isEditMode && !editingRuleId) {
      setSaveMessage({
        type: "error",
        text: "수정 대상 ruleId가 없어 저장할 수 없습니다.",
      });
      return;
    }

    setIsSaving(true);
    setSavingAction(action);
    setSaveMessage(null);

    try {
      const payload = buildSavePayload(action);
      const response = await fetch("/api/admin/university-conversion", {
        method: isEditMode ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const json =
        (await response.json()) as SaveUniversityConversionResponse;

      if (!response.ok || !json.success) {
        const firstFieldError = Object.values(json.fieldErrors ?? {}).find(
          (value) => normalizeText(value).length > 0
        );

        throw new Error(
          firstFieldError || json.message || "환산규칙 저장에 실패했습니다."
        );
      }

      const defaultSuccessMessage =
        action === "draft"
          ? "환산규칙이 임시저장되었습니다."
          : action === "review"
          ? "환산규칙이 검수요청 상태로 저장되었습니다."
          : isEditMode
          ? "환산규칙이 수정되어 다시 활성화되었습니다."
          : "환산규칙이 활성화 저장되었습니다.";

      const savedRuleId = json.data?.ruleId || editingRuleId || "";

      if (action === "activate" && savedRuleId) {
        syncActivatedRuleFromServer(
          savedRuleId,
          json.data?.targetValues ?? targetValues
        );
        return;
      }

      setSaveMessage({
        type: "success",
        text: json.message || defaultSuccessMessage,
      });
    } catch (error) {
      setSaveMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "환산규칙 저장 중 오류가 발생했습니다.",
      });
    } finally {
      setIsSaving(false);
      setSavingAction(null);
    }
  }

  return (
    <PageShell>
      <header className="rounded-[28px] border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 px-6 py-5 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin"
                className="text-sm font-medium text-slate-500 transition hover:text-slate-700"
              >
                관리자 홈
              </Link>
              <span className="text-slate-300">/</span>
              <Link
                href="/admin/university-conversion"
                className="text-sm font-medium text-slate-500 transition hover:text-slate-700"
              >
                대학별 환산규칙 설정
              </Link>
              <span className="text-slate-300">/</span>
              <Link
                href="/admin/university-conversion/test-score"
                className="text-sm font-medium text-slate-500 transition hover:text-slate-700"
              >
                테스트 성적 입력
              </Link>
            </div>

            <div>
              <h1 className="text-[24px] font-bold tracking-tight text-slate-900">
                {isEditMode ? "대학별 환산규칙 수정" : "대학별 환산규칙 설정"}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {isEditMode
                  ? "선택한 활성 규칙의 대상 정보를 불러와 수정한 뒤 다시 활성화할 수 있습니다."
                  : "AdmissionResult 기준 대상 선택과 테스트 성적 환산 검증을 함께 관리합니다. 전형유형 선택 후에는 계열과 전형명 중 하나를 먼저 선택할 수 있습니다."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ActionChip tone={targetStatusTone}>
              {loadingAdmissionTargets
                ? "대상 옵션 로딩 중"
                : admissionTargetCatalogRows.length > 0
                ? `대상 옵션 ${admissionTargetCatalogRows.length}건 연결`
                : "대상 옵션 없음"}
            </ActionChip>

            <ActionChip tone={testDataStatusTone}>
              {loadingTestScore
                ? "테스트 성적 로딩 중"
                : testSetId
                ? `연결된 테스트셋: ${testSetName || "이름 없음"}`
                : "연결된 테스트셋 없음"}
            </ActionChip>

            <Link
              href="/admin/university-conversion/active-rules"
              className="inline-flex h-10 items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
            >
              활성 규칙 목록
            </Link>

            <button
              type="button"
              onClick={handleApplyAllActiveRules}
              disabled={isSaving || isApplyingActiveRules}
              className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                isSaving || isApplyingActiveRules
                  ? "cursor-not-allowed bg-slate-300 text-white"
                  : "bg-emerald-600 text-white hover:bg-emerald-700"
              }`}
            >
              {isApplyingActiveRules ? "활성규칙 일괄 적용 중..." : "활성규칙 일괄 적용"}
            </button>

            <Link
              href="/admin/university-conversion/rules"
              className="inline-flex h-10 items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
            >
              전체 규칙 이력
            </Link>

            <Link
              href="/admin/university-conversion/test-score"
              className="inline-flex h-10 items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
            >
              테스트 성적 입력 바로가기
            </Link>
          </div>
        </div>
      </header>

      {isEditMode ? (
        <div className="rounded-[24px] border border-blue-200 bg-blue-50 px-6 py-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-sm font-semibold text-blue-800">
                수정 모드로 진입했습니다.
              </div>
              <p className="mt-1 text-sm text-blue-700">
                ruleId: {editingRuleId || "-"} / 저장된 환산규칙 상세값을 ruleId
                기준으로 불러와 수정할 수 있습니다.
              </p>
            </div>

            <ActionChip tone="blue">수정 후 다시 활성화 가능</ActionChip>
          </div>
        </div>
      ) : null}

      {isEditMode && loadingRuleDetail ? (
        <div className="rounded-[24px] border border-slate-200 bg-white px-6 py-4 text-sm font-medium text-slate-600">
          저장된 환산규칙을 불러오는 중입니다.
        </div>
      ) : null}

      {isEditMode && ruleDetailMessage ? (
        <div className="rounded-[24px] border border-rose-200 bg-rose-50 px-6 py-4 text-sm font-medium text-rose-700">
          {ruleDetailMessage}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_420px]">
        <div className="space-y-5">
<SectionCard
  title="환산 규칙 대상 설정"
  description="AdmissionResult 기준으로 지역 → 대학 → 전형유형까지 선택한 뒤, 계열과 전형명 중 하나를 먼저 선택할 수 있습니다. 지역, 대학, 전형유형은 필수이며, 이후 항목은 선택 범위에 따라 같은 성적을 반영합니다. 규칙 적용 우선순위는 모집단위 → 단과대학 → 전형명 → 계열 순서이며, 더 세부적인 규칙이 있으면 해당 규칙이 먼저 적용됩니다."
  right={
    <div className="flex flex-wrap items-center gap-2">
      <ActionChip tone={requiredTargetReady ? "emerald" : "amber"}>
        {requiredTargetReady ? "필수값 입력 완료" : "필수값 입력 필요"}
      </ActionChip>
      <ActionChip tone="blue">{targetApplyScopeChipLabel}</ActionChip>
      <ActionChip tone="slate">
        현재 매칭 {targetMatchRows.length}건
      </ActionChip>
    </div>
  }
>

            <div className="space-y-4">
              {admissionTargetMessage ? (
                <div className="rounded-[20px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  {admissionTargetMessage}
                </div>
              ) : null}

              <div className="rounded-[22px] border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                {targetApplyScopeMessage}
              </div>

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div className="space-y-2">
                  <FieldLabel label="지역" required />
                  <SelectField
                    value={targetValues.region}
                    onChange={(value) => updateTargetValue("region", value)}
                    placeholder={
                      loadingAdmissionTargets ? "불러오는 중" : "지역 선택"
                    }
                    options={regionOptions}
                    disabled={
                      loadingAdmissionTargets || regionOptions.length === 0
                    }
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel label="대학" required />
                  <SelectField
                    value={targetValues.university}
                    onChange={(value) => updateTargetValue("university", value)}
                    placeholder={
                      !targetValues.region ? "먼저 지역 선택" : "대학 선택"
                    }
                    options={universityOptions}
                    disabled={
                      !targetValues.region || universityOptions.length === 0
                    }
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel label="전형유형" required />
                  <SelectField
                    value={targetValues.admissionType}
                    onChange={(value) =>
                      updateTargetValue("admissionType", value)
                    }
                    placeholder={
                      !targetValues.university
                        ? "먼저 대학 선택"
                        : "전형유형 선택"
                    }
                    options={admissionTypeOptions}
                    disabled={
                      !targetValues.university ||
                      admissionTypeOptions.length === 0
                    }
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel label="계열" />
                  <SelectField
                    value={targetValues.track}
                    onChange={(value) => updateTargetValue("track", value)}
                    placeholder={
                      !targetValues.admissionType
                        ? "먼저 전형유형 선택"
                        : "계열 선택"
                    }
                    options={trackOptions}
                    disabled={
                      !targetValues.admissionType || trackOptions.length === 0
                    }
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel label="전형명" />
                  <SelectField
                    value={targetValues.admissionName}
                    onChange={(value) =>
                      updateTargetValue("admissionName", value)
                    }
                    placeholder={
                      !targetValues.admissionType
                        ? "먼저 전형유형 선택"
                        : "전형명 선택"
                    }
                    options={admissionNameOptions}
                    disabled={
                      !targetValues.admissionType ||
                      admissionNameOptions.length === 0
                    }
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel label="단과대학" />
                  <SelectField
                    value={targetValues.collegeName}
                    onChange={(value) =>
                      updateTargetValue("collegeName", value)
                    }
                    placeholder={
                      !targetValues.admissionType
                        ? "먼저 전형유형 선택"
                        : !targetValues.track && !targetValues.admissionName
                        ? "계열 또는 전형명 먼저 선택"
                        : "단과대학 선택"
                    }
                    options={collegeNameOptions}
                    disabled={
                      !targetValues.admissionType ||
                      (!targetValues.track && !targetValues.admissionName) ||
                      collegeNameOptions.length === 0
                    }
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel label="모집단위" />
                  <SelectField
                    value={targetValues.recruitmentUnit}
                    onChange={(value) =>
                      updateTargetValue("recruitmentUnit", value)
                    }
                    placeholder={
                      !targetValues.admissionType
                        ? "먼저 전형유형 선택"
                        : !targetValues.track && !targetValues.admissionName
                        ? "계열 또는 전형명 먼저 선택"
                        : "모집단위 선택"
                    }
                    options={recruitmentUnitOptions}
                    disabled={
                      !targetValues.admissionType ||
                      (!targetValues.track && !targetValues.admissionName) ||
                      recruitmentUnitOptions.length === 0
                    }
                  />
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="교과 반영 계산 방식"
            description="대학별 기준에 따라 공통/일반선택과 진로선택/전문교과를 통합 선발하거나, 분리 계산 후 비율식으로 합산할 수 있습니다."
            right={
              <ActionChip tone="blue">
                {integratedSelectionDescription}
              </ActionChip>
            }
          >
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleChangeSubjectCalculationMode("integrated")}
                  className={`rounded-[24px] border px-5 py-4 text-left transition ${
                    subjectCalculationMode === "integrated"
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="text-sm font-semibold">통합 선발형</div>
                  <p
                    className={`mt-2 text-sm leading-6 ${
                      subjectCalculationMode === "integrated"
                        ? "text-slate-100"
                        : "text-slate-500"
                    }`}
                  >
                    공통/일반선택과 진로선택/전문교과를 하나의 선발 풀로 보고
                    우수 과목을 함께 선발합니다.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleChangeSubjectCalculationMode("separate_weighted")
                  }
                  className={`rounded-[24px] border px-5 py-4 text-left transition ${
                    subjectCalculationMode === "separate_weighted"
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="text-sm font-semibold">분리 합산형</div>
                  <p
                    className={`mt-2 text-sm leading-6 ${
                      subjectCalculationMode === "separate_weighted"
                        ? "text-slate-100"
                        : "text-slate-500"
                    }`}
                  >
                    공통/일반선택 점수와 진로선택/전문교과 점수를 각각 계산한 뒤
                    최종 환산 계산식에서 합산합니다.
                  </p>
                </button>
              </div>
              {subjectCalculationMode === "integrated" ? (
                <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
                  <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => setIntegratedSelectionMode("count_limit")}
                          className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                            integratedSelectionMode === "count_limit"
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                          }`}
                        >
                          과목수 입력 후 상위 반영
                        </button>

                        <button
                          type="button"
                          onClick={() => setIntegratedSelectionMode("all_selected")}
                          className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                            integratedSelectionMode === "all_selected"
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                          }`}
                        >
                          선택 교과 전체 반영
                        </button>
                      </div>

                      <p className="text-sm leading-6 text-slate-600">
                        {integratedSelectionMode === "count_limit"
                          ? INTEGRATED_COUNT_LIMIT_GUIDE_TEXT
                          : "전체 교과 반영 모드에서는 선택된 공통/일반선택·진로/전문교과를 모두 하나의 풀로 합산하여 반영합니다."}
                      </p>
                    </div>

                    {integratedSelectionMode === "count_limit" ? (
                      <div className="grid gap-4">
                        <div className="space-y-2">
                          <FieldLabel label="전체 반영과목수" required />
                          <TextField
                            value={integratedTotalReflectionCount}
                            onChange={setIntegratedTotalReflectionCount}
                            placeholder="예: 전과목 또는 20"
                            disabled={isSaving}
                          />
                        </div>

                        <div className="space-y-2">
                          <FieldLabel
                            label="진로선택/전문교과 최대 과목수"
                            required
                          />
                          <NumberField
                            value={integratedMaxCareerReflectionCount}
                            onChange={setIntegratedMaxCareerReflectionCount}
                            placeholder="예: 5 / 전체 통합 정렬은 0"
                            disabled={isSaving}
                          />
                        </div>

                        <div className="space-y-2">
                          <FieldLabel label="공통/일반선택 교과별 최대 반영 과목수" />
                          <NumberField
                            value={integratedMaxPerSubjectReflectionCount}
                            onChange={setIntegratedMaxPerSubjectReflectionCount}
                            placeholder="예: 3 / 미사용은 0"
                            disabled={isSaving}
                          />
                        </div>

                        <div className="space-y-2">
                          <FieldLabel label="국어·영어·수학 전체 상위 반영 과목수" />
                          <NumberField
                            value={integratedKoreanEnglishMathReflectionCount}
                            onChange={setIntegratedKoreanEnglishMathReflectionCount}
                            placeholder="예: 9 / 미사용은 0"
                            disabled={isSaving}
                          />
                        </div>

                        <div className="space-y-2">
                          <FieldLabel label="국어·수학 전체 상위 반영 과목수" />
                          <NumberField
                            value={integratedKoreanMathReflectionCount}
                            onChange={setIntegratedKoreanMathReflectionCount}
                            placeholder="예: 5 / 미사용은 0"
                            disabled={isSaving}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-[20px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                        선택된 교과 전체를 반영합니다. 별도의 과목 수 입력은 사용하지 않습니다.
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard
            title="공통/일반선택과목 반영 설정"
            description="반영할 교과를 먼저 선택하고, 분리 합산형일 때는 전과목 여부와 반영 과목 수를 교과별로 설정합니다. 통합 선발형일 때는 상위 과목 수 반영 또는 선택 교과 전체 반영을 별도로 사용합니다."
            right={
              <div className="flex flex-wrap items-center gap-4">
                <ActionChip
                  tone={
                    subjectCalculationMode === "integrated" ? "blue" : "slate"
                  }
                >
                  {subjectCalculationMode === "integrated"
                    ? `통합 선발형 / ${integratedSelectionModeLabel}`
                    : "분리 합산형"}
                </ActionChip>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-600">
                    공통/일반선택 반영
                  </span>
                  <ToggleSwitch
                    checked={includeCommonGeneralSubjects}
                    onChange={setIncludeCommonGeneralSubjects}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-600">
                    공통교과 포함
                  </span>
                  <ToggleSwitch
                    checked={includeCommonSubjects}
                    onChange={setIncludeCommonSubjects}
                    disabled={!includeCommonGeneralSubjects}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-600">
                    일반선택
                  </span>
                  <ToggleSwitch
                    checked={includeRegularElectiveSubjects}
                    onChange={setIncludeRegularElectiveSubjects}
                    disabled={!includeCommonGeneralSubjects}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-600">
                    가중치 적용
                  </span>
                  <ToggleSwitch
                    checked={applyCommonWeight}
                    onChange={setApplyCommonWeight}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-600">
                    학점반영
                  </span>
                  <ToggleSwitch
                    checked={applyUnitWeight}
                    onChange={setApplyUnitWeight}
                  />
                </div>
              </div>
            }
          >
            <div className="space-y-4">
              <div className="rounded-[22px] border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-700">
                공통/일반선택 반영을 OFF로 설정하면 공통교과와 일반선택이 모두
                계산에서 제외됩니다. ON일 때 공통교과 포함을 OFF로 설정하면
                일반선택만 반영되고, 일반선택을 OFF로 설정하면 공통교과만
                반영됩니다. 둘 다 ON이면 공통교과와 일반선택을 함께 반영합니다.
              </div>

              <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-700">
                      공통/일반선택 선발 방식
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      교과별 반영 과목 수 방식 또는 선택 교과 전체 중 상위 N과목 방식 중 하나를 선택합니다.
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCommonSelectionMode("per_subject_count")}
                      disabled={subjectCalculationMode === "integrated"}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        commonSelectionMode === "per_subject_count"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      } ${
                        subjectCalculationMode === "integrated"
                          ? "cursor-not-allowed opacity-60"
                          : ""
                      }`}
                    >
                      교과별 반영 과목 수
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setCommonSelectionMode("top_n_across_selected_subjects")
                      }
                      disabled={subjectCalculationMode === "integrated"}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        commonSelectionMode === "top_n_across_selected_subjects"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      } ${
                        subjectCalculationMode === "integrated"
                          ? "cursor-not-allowed opacity-60"
                          : ""
                      }`}
                    >
                      선택 교과 전체 중 상위 N과목
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_220px_220px] md:items-end">
                  <p className="text-sm leading-6 text-slate-600">
                    {subjectCalculationMode === "integrated"
                      ? "통합 선발형에서는 공통/일반선택과 진로/전문교과가 하나의 풀에서 함께 선발되므로 이 설정을 별도로 사용하지 않습니다."
                      : commonSelectionMode === "top_n_across_selected_subjects"
                      ? "선택한 공통/일반선택 교과 전체를 하나의 후보 풀로 보고 성적이 높은 순으로 상위 과목만 반영합니다. 필요하면 한 교과당 반영 가능한 최대 과목 수도 함께 제한할 수 있습니다."
                      : "선택한 각 교과별로 전과목 반영 여부와 반영 과목 수를 적용합니다."}
                  </p>

                  {subjectCalculationMode !== "integrated" &&
                  commonSelectionMode === "top_n_across_selected_subjects" ? (
                    <>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">
                          상위 반영 과목 수
                        </label>
                        <NumberField
                          value={commonTopReflectionCount}
                          onChange={setCommonTopReflectionCount}
                          placeholder="예: 6"
                          disabled={isSaving}
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">
                          한 교과당 최대 과목수
                        </label>
                        <NumberField
                          value={commonMaxPerSubjectReflectionCount}
                          onChange={setCommonMaxPerSubjectReflectionCount}
                          placeholder="예: 2 / 미사용은 0"
                          disabled={isSaving}
                        />
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                  <div className="text-sm font-semibold text-slate-700">
                    사회/과학 반영 방식
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSocialScienceSelectionMode("combined_subjects")
                      }
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        socialScienceSelectionMode === "combined_subjects"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      }`}
                    >
                      통합 과목 방식
                    </button>

                    <button
                      type="button"
                      onClick={() => setSocialScienceSelectionMode("best_group")}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        socialScienceSelectionMode === "best_group"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      }`}
                    >
                      우수 교과 방식
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-700">
                          영어에 제2외국어 포함
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          일본어, 중국어 등 포함
                        </div>
                      </div>
                      <ToggleSwitch
                        checked={includeSecondForeignLanguageInEnglish}
                        onChange={setIncludeSecondForeignLanguageInEnglish}
                      />
                    </div>
                  </div>

                  <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-700">
                          사회에 한국사 포함
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          사회 선택 시 한국사 포함
                        </div>
                      </div>
                      <ToggleSwitch
                        checked={includeKoreanHistoryInSocial}
                        onChange={setIncludeKoreanHistoryInSocial}
                      />
                    </div>
                  </div>

                  <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-700">
                          사회/과학에 한국사 포함
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          통합 과목 방식에서 사용
                        </div>
                      </div>
                      <ToggleSwitch
                        checked={includeKoreanHistoryInSocialScience}
                        onChange={setIncludeKoreanHistoryInSocialScience}
                      />
                    </div>
                  </div>

                  <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-700">
                          우수 교과 방식에 한국사 포함
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          사회군 비교 시 한국사 포함
                        </div>
                      </div>
                      <ToggleSwitch
                        checked={includeKoreanHistoryInSocialWhenBestGroup}
                        onChange={setIncludeKoreanHistoryInSocialWhenBestGroup}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-700">
                      공통/일반선택 가중치 방식
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      가중치 적용이 ON일 때만 실제 계산에 사용됩니다. 교과별 직접 입력 또는 우수 성적 교과순 중 하나를 선택하세요.
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCommonWeightMode("by_subject")}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        commonWeightMode === "by_subject"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      }`}
                    >
                      교과별 직접 입력
                    </button>

                    <button
                      type="button"
                      onClick={() => setCommonWeightMode("by_rank")}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        commonWeightMode === "by_rank"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      }`}
                    >
                      우수 성적 교과순
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)] lg:items-start">
                  <p className="text-sm leading-6 text-slate-600">
                    {commonWeightMode === "by_rank"
                      ? "선택된 교과별 반영점수를 먼저 계산한 뒤, 평균이 높은 교과부터 1순위·2순위·3순위 순으로 가중치를 적용합니다. 동점이면 화면에 표시된 교과 순서(국어→수학→영어→한국사→사회→과학→사회/과학→기타과목)를 우선합니다."
                      : "각 교과 라인에 직접 입력한 가중치를 그대로 적용합니다. 예: 국어 40, 수학 35, 영어 25"}
                  </p>

                  {applyCommonWeight && commonWeightMode === "by_rank" ? (
                    <div className="rounded-[20px] border border-amber-200 bg-amber-50 px-4 py-4">
                      <div className="text-sm font-semibold text-amber-900">
                        우수 성적 교과순 가중치
                      </div>
                      <div className="mt-1 text-xs leading-5 text-amber-800">
                        현재 선택된 교과 수만큼 순위 가중치를 입력하세요. 입력하지 않은 순위는 저장 시 오류로 안내됩니다.
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {Array.from(
                          {
                            length: Math.max(
                              1,
                              commonSubjectKeys.filter(
                                (subjectLabel) =>
                                  commonSubjectSelections[subjectLabel] === true
                              ).length
                            ),
                          },
                          (_, index) => {
                            const rankKey = String(index + 1);
                            return (
                              <div key={rankKey} className="space-y-2">
                                <label className="text-sm font-semibold text-amber-900">
                                  {rankKey}순위 가중치(%)
                                </label>
                                <NumberField
                                  value={commonRankWeights[rankKey] ?? ""}
                                  onChange={(value) =>
                                    handleChangeCommonRankWeight(rankKey, value)
                                  }
                                  placeholder={rankKey === "1" ? "예: 40" : "예: 30"}
                                  disabled={!applyCommonWeight || isSaving}
                                />
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-6 text-slate-600">
                      {applyCommonWeight
                        ? "현재는 교과별 직접 입력 가중치가 활성화되어 있습니다. 아래 표에서 각 교과별 가중치를 입력하세요."
                        : "가중치 적용이 OFF입니다. 현재는 교과별/교과순 가중치가 계산에 반영되지 않습니다."}
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto rounded-[24px] border border-slate-200">
                <div className="min-w-[980px]">
                  <div className="grid grid-cols-[170px_repeat(8,minmax(0,1fr))] border-b border-slate-200 bg-slate-50">
                    <div className="px-4 py-4 text-sm font-semibold text-slate-700">
                      설정 항목
                    </div>
                    {commonSubjects.map((subject) => (
                      <div
                        key={subject.label}
                        className="border-l border-slate-200 px-3 py-4"
                      >
                        <SubjectHeader
                          label={subject.label}
                          subTag={subject.subTag}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-[170px_repeat(8,minmax(0,1fr))] border-b border-slate-200">
                    <div className="flex items-center px-4 py-4 text-sm font-medium text-slate-600">
                      반영 여부
                    </div>
                    {commonSubjects.map((subject) => (
                      <div
                        key={subject.label}
                        className="flex items-center justify-center border-l border-slate-200 px-3 py-4"
                      >
                        <ToggleSwitch
                          checked={commonSubjectSelections[subject.label] === true}
                          onChange={(checked) =>
                            handleChangeCommonSubjectSelection(
                              subject.label,
                              checked
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-[170px_repeat(8,minmax(0,1fr))] border-b border-slate-200">
                    <div className="flex items-center px-4 py-4 text-sm font-medium text-slate-600">
                      전체 반영
                    </div>
                    {commonSubjects.map((subject) => {
                      const disabled =
                        !commonSubjectSelections[subject.label] ||
                        subjectCalculationMode === "integrated" ||
                        commonSelectionMode === "top_n_across_selected_subjects";

                      return (
                        <div
                          key={subject.label}
                          className="flex items-center justify-center border-l border-slate-200 px-3 py-4"
                        >
                          <ToggleSwitch
                            checked={commonUseAllSubjects[subject.label] === true}
                            onChange={(checked) =>
                              handleChangeCommonUseAllSubjects(
                                subject.label,
                                checked
                              )
                            }
                            disabled={disabled}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-[170px_repeat(8,minmax(0,1fr))] border-b border-slate-200">
                    <div className="flex items-center px-4 py-4 text-sm font-medium text-slate-600">
                      반영 과목 수
                    </div>
                    {commonSubjects.map((subject) => {
                      const selected = commonSubjectSelections[subject.label];
                      const useAllSubjects =
                        commonUseAllSubjects[subject.label] === true;
                      return (
                        <div
                          key={subject.label}
                          className="border-l border-slate-200 px-3 py-4"
                        >
                          <NumberField
                            value={commonReflectionCounts[subject.label] ?? ""}
                            onChange={(value) =>
                              handleChangeCommonReflectionCount(
                                subject.label,
                                value
                              )
                            }
                            placeholder={
                              subjectCalculationMode === "integrated"
                                ? "통합 선발형에서 미사용"
                                : commonSelectionMode === "top_n_across_selected_subjects"
                                ? "상위 N 방식 사용"
                                : useAllSubjects
                                ? "전과목"
                                : "반영 수"
                            }
                            disabled={
                              !selected ||
                              useAllSubjects ||
                              subjectCalculationMode === "integrated" ||
                              commonSelectionMode === "top_n_across_selected_subjects"
                            }
                          />
                        </div>
                      );
                    })}
                  </div>

                  {commonWeightMode === "by_subject" ? (
                    <div className="grid grid-cols-[170px_repeat(8,minmax(0,1fr))]">
                      <div className="flex items-center px-4 py-4 text-sm font-medium text-slate-600">
                        교과별 가중치
                      </div>
                      {commonSubjects.map((subject) => (
                        <div
                          key={subject.label}
                          className="border-l border-slate-200 px-3 py-4"
                        >
                          <NumberField
                            value={commonWeights[subject.label] ?? ""}
                            onChange={(value) =>
                              handleChangeCommonWeight(subject.label, value)
                            }
                            placeholder={applyCommonWeight ? "예: 120" : "100"}
                            disabled={
                              !commonSubjectSelections[subject.label] ||
                              !applyCommonWeight
                            }
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-[170px_repeat(8,minmax(0,1fr))]">
                      <div className="flex items-center px-4 py-4 text-sm font-medium text-slate-600">
                        우수 성적 교과순 가중치
                      </div>
                      <div className="col-span-8 border-l border-slate-200 px-4 py-4 text-sm leading-6 text-slate-600">
                        {applyCommonWeight
                          ? Array.from(
                              {
                                length: Math.max(
                                  1,
                                  commonSubjectKeys.filter(
                                    (subjectLabel) =>
                                      commonSubjectSelections[subjectLabel] ===
                                      true
                                  ).length
                                ),
                              },
                              (_, index) =>
                                `${index + 1}순위 ${
                                  commonRankWeights[String(index + 1)] || "100"
                                }%`
                            ).join(" / ")
                          : "가중치 적용 OFF"}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title={careerAchievementSectionTitle}
            description={
              subjectCalculationMode === "integrated"
                ? "통합 선발형에서는 진로선택과 전문교과도 공통/일반선택과 함께 선발 풀에 포함됩니다. 성취도 환산 기준(A/B/C)과 설명식은 기존 입력 영역에서 그대로 입력·저장합니다."
                : "진로선택과 전문교과를 통합한 6개 과목군 기준으로 반영 여부와 반영 수를 설정합니다."
            }
            right={
              <div className="flex flex-wrap items-center gap-4">
                <ActionChip
                  tone={
                    subjectCalculationMode === "integrated" ? "blue" : "slate"
                  }
                >
                  {subjectCalculationMode === "integrated"
                    ? "통합 선발형"
                    : "분리 합산형"}
                </ActionChip>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-600">
                    진로선택
                  </span>
                  <ToggleSwitch
                    checked={includeCareerSelectionSubjects}
                    onChange={setIncludeCareerSelectionSubjects}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-600">
                    전문교과
                  </span>
                  <ToggleSwitch
                    checked={includeSpecializedSubjects}
                    onChange={setIncludeSpecializedSubjects}
                  />
                </div>
              </div>
            }
          >
            <div className="space-y-5">
              <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
                진로선택 스위치를 OFF로 하면 전문교과만 반영하고, 전문교과
                스위치를 OFF로 하면 진로선택만 반영합니다. 둘 다 ON이면
                진로선택과 전문교과를 모두 반영합니다.
              </div>

              <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
                {subjectCalculationMode === "integrated"
                  ? integratedSelectionMode === "all_selected"
                    ? "통합 선발형 전체 반영 모드에서는 선택된 진로선택/전문교과 과목군이 공통/일반선택과 함께 하나의 선발 풀에 모두 포함됩니다."
                    : "통합 선발형 과목수 제한 모드에서는 선택된 진로선택/전문교과 과목군이 공통/일반선택과 함께 하나의 선발 풀에서 선발되며, 최대 과목수 제한이 적용될 수 있습니다."
                  : "분리 합산형에서는 선택된 진로선택/전문교과 과목군별로 반영 과목 수를 적용해 별도 평균 점수를 계산합니다."}
              </div>

              <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-700">
                      진로선택/전문교과 선발 방식
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      교과별 반영 과목 수 방식 또는 선택 교과 전체 중 상위 N과목 방식 중 하나를 선택합니다.
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCareerSelectionMode("per_subject_count")}
                      disabled={subjectCalculationMode === "integrated"}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        careerSelectionMode === "per_subject_count"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      } ${
                        subjectCalculationMode === "integrated"
                          ? "cursor-not-allowed opacity-60"
                          : ""
                      }`}
                    >
                      교과별 반영 과목 수
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setCareerSelectionMode("top_n_across_selected_subjects")
                      }
                      disabled={subjectCalculationMode === "integrated"}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        careerSelectionMode === "top_n_across_selected_subjects"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      } ${
                        subjectCalculationMode === "integrated"
                          ? "cursor-not-allowed opacity-60"
                          : ""
                      }`}
                    >
                      선택 교과 전체 중 상위 N과목
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_220px] md:items-end">
                  <p className="text-sm leading-6 text-slate-600">
                    {subjectCalculationMode === "integrated"
                      ? "통합 선발형에서는 진로선택/전문교과가 공통/일반선택과 함께 하나의 풀에서 선발되므로 이 설정을 별도로 사용하지 않습니다."
                      : careerSelectionMode === "top_n_across_selected_subjects"
                      ? "선택한 교과 전체를 하나의 후보 풀로 보고 성적이 높은 순으로 상위 과목만 반영합니다."
                      : "선택한 각 교과별로 반영 과목 수 또는 전과목 반영 여부를 적용합니다."}
                  </p>

                  {subjectCalculationMode !== "integrated" &&
                  careerSelectionMode === "top_n_across_selected_subjects" ? (
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-slate-700">
                        상위 반영 과목 수
                      </label>
                      <NumberField
                        value={careerTopReflectionCount}
                        onChange={setCareerTopReflectionCount}
                        placeholder="예: 3"
                        disabled={isSaving}
                      />
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-700">
                      미반영 과목 0점 처리
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      OFF: 실제 점수가 있는 과목만 반영 / ON: 부족한 과목은 0점으로 채워 반영 과목 수 기준 평균 계산
                    </div>
                  </div>

                  <ToggleSwitch
                    checked={careerMissingSubjectScoreAsZero}
                    onChange={setCareerMissingSubjectScoreAsZero}
                    disabled={subjectCalculationMode === "integrated"}
                  />
                </div>

                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {subjectCalculationMode === "integrated"
                    ? "통합 선발형에서는 과목군별 반영 과목 수를 따로 사용하지 않아 이 옵션을 적용하지 않습니다."
                    : careerMissingSubjectScoreAsZero
                    ? "현재 모드: 설정한 반영 과목 수보다 실제 반영 과목이 적으면 부족한 과목은 0점으로 채워 평균합니다."
                    : "현재 모드: 실제 점수가 있는 과목만으로 평균합니다."}
                </p>
              </div>

              <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-700">
                      사회/과학 반영 방식
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      사회와 과학이 모두 선택된 경우 진로선택/전문교과 반영 방식
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCareerSocialScienceSelectionMode("separate")}
                      disabled={
                        subjectCalculationMode === "integrated" &&
                        socialScienceSelectionMode === "best_group"
                      }
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        effectiveCareerSocialScienceSelectionMode === "separate"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      } ${
                        subjectCalculationMode === "integrated" &&
                        socialScienceSelectionMode === "best_group"
                          ? "cursor-not-allowed opacity-60"
                          : ""
                      }`}
                    >
                      분리 반영 방식
                    </button>

                    <button
                      type="button"
                      onClick={() => setCareerSocialScienceSelectionMode("best_group")}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        effectiveCareerSocialScienceSelectionMode === "best_group"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      }`}
                    >
                      우수 교과 방식
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {subjectCalculationMode === "integrated" &&
                  socialScienceSelectionMode === "best_group"
                    ? "교과 반영 계산 방식이 통합 선발형이고 공통/일반선택의 사회/과학 반영 방식이 우수 교과 방식이므로, 이 설정도 자동으로 우수 교과 방식이 적용됩니다."
                    : effectiveCareerSocialScienceSelectionMode === "best_group"
                    ? "사회와 과학이 모두 선택된 경우 두 과목군 중 평균이 더 높은 쪽만 반영합니다."
                    : "사회와 과학은 각각 독립된 과목군으로 반영합니다."}
                </p>
              </div>

              <div className="overflow-x-auto">
                <div className="min-w-[980px]">
                  <div className="grid grid-cols-[180px_repeat(6,minmax(110px,1fr))] gap-3">
                    <div className="flex items-center text-sm font-semibold text-slate-700">
                      구분
                    </div>

                    {careerSubjectKeys.map((subject) => (
                      <div
                        key={`${subject}-career-header`}
                        className="flex min-h-[64px] items-center justify-center rounded-[20px] border border-slate-200 bg-slate-50 px-3 py-3"
                      >
                        <SubjectHeader label={subject} />
                      </div>
                    ))}

                    <div className="flex items-center text-sm font-semibold text-slate-700">
                      반영여부
                    </div>

                    {careerSubjectKeys.map((subject) => {
                      const selected = careerSubjectSelections[subject] === true;

                      return (
                        <div
                          key={`${subject}-career-selected`}
                          className="flex h-14 items-center justify-center rounded-[20px] border border-slate-200 bg-white px-3"
                        >
                          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={(event) =>
                                handleChangeCareerSubjectSelection(
                                  subject,
                                  event.target.checked
                                )
                              }
                              className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-300"
                            />
                            반영
                          </label>
                        </div>
                      );
                    })}

                    <div className="flex items-center text-sm font-semibold text-slate-700">
                      전과목
                    </div>

                    {careerSubjectKeys.map((subject) => {
                      const selected = careerSubjectSelections[subject] === true;
                      const useAllSubjects =
                        careerUseAllSubjects[subject] === true;

                      return (
                        <div
                          key={`${subject}-career-all`}
                          className="flex h-14 items-center justify-center rounded-[20px] border border-slate-200 bg-white px-3"
                        >
                          <ToggleSwitch
                            checked={useAllSubjects}
                            onChange={(next) =>
                              handleChangeCareerUseAllSubjects(subject, next)
                            }
                            disabled={
                              !selected ||
                              subjectCalculationMode === "integrated"
                            }
                          />
                        </div>
                      );
                    })}

                    <div className="flex items-center text-sm font-semibold text-slate-700">
                      반영 과목 수
                    </div>

                    {careerSubjectKeys.map((subject) => {
                      const selected = careerSubjectSelections[subject] === true;
                      const useAllSubjects =
                        careerUseAllSubjects[subject] === true;

                      return (
                        <NumberField
                          key={`${subject}-career-count`}
                          value={careerReflectionCounts[subject] ?? ""}
                          onChange={(value) =>
                            handleChangeCareerReflectionCount(subject, value)
                          }
                          placeholder={
                            subjectCalculationMode === "integrated"
                              ? "통합 선발형 사용"
                              : "반영 수"
                          }
                          disabled={
                            !selected ||
                            useAllSubjects ||
                            subjectCalculationMode === "integrated"
                          }
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-700">
                      성취도 점수 반영 방식
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      직접 점수 입력 또는 성취도 비율법 등급표 적용 중 선택
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCareerAchievementScoreMode("direct_score")}
                      disabled={isCareerAchievementInputDisabled}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        careerAchievementScoreMode === "direct_score"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      } ${isCareerAchievementInputDisabled ? "cursor-not-allowed opacity-60" : ""}`}
                    >
                      직접 점수 입력
                    </button>
                    <button
                      type="button"
                      onClick={() => setCareerAchievementScoreMode("ratio_grade")}
                      disabled={isCareerAchievementInputDisabled}
                      className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                        careerAchievementScoreMode === "ratio_grade"
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      } ${isCareerAchievementInputDisabled ? "cursor-not-allowed opacity-60" : ""}`}
                    >
                      성취도 비율법 등급표 적용
                    </button>
                  </div>
                </div>

                {careerAchievementScoreMode === "ratio_grade" ? (
                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setCareerAchievementAutoGradeMode("manual")}
                        disabled={isCareerAchievementInputDisabled}
                        className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                          careerAchievementAutoGradeMode === "manual"
                            ? "bg-blue-600 text-white"
                            : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                        } ${isCareerAchievementInputDisabled ? "cursor-not-allowed opacity-60" : ""}`}
                      >
                        기존 대응 등급 입력
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCareerAchievementAutoGradeMode(
                            "fixed_ratio_percentile_auto"
                          )
                        }
                        disabled={isCareerAchievementInputDisabled}
                        className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
                          careerAchievementAutoGradeMode ===
                          "fixed_ratio_percentile_auto"
                            ? "bg-blue-600 text-white"
                            : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                        } ${isCareerAchievementInputDisabled ? "cursor-not-allowed opacity-60" : ""}`}
                      >
                        과목별 비율 자동 계산
                      </button>
                    </div>

                    <div className="rounded-[20px] border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-700">
                      {careerAchievementAutoGradeMode ===
                      "fixed_ratio_percentile_auto"
                        ? "현재 모드: 테스트셋 성적행에 입력된 과목별 A비율/B비율/C비율을 참고하여 과목별 대응 등급을 자동 계산합니다."
                        : "현재 모드: 성취도 A/B/C 대응 등급을 직접 입력하고, 아래 성취도 비율법 등급표의 환산점수를 적용합니다."}
                    </div>
                  </div>
                ) : null}

                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {careerAchievementScoreMode === "direct_score"
                    ? "현재 모드: 성취도 A/B/C에 직접 환산점수를 입력합니다."
                    : isAutoCareerAchievementGradeMode
                    ? "현재 모드: 테스트셋의 각 과목 행에 저장된 성취도 비율을 기준으로 과목별 대응 등급을 자동 계산하고, 아래 성취도 비율법 등급표의 환산점수를 적용합니다."
                    : "현재 모드: 성취도 A/B/C 대응 등급을 직접 입력하고, 아래 성취도 비율법 등급표의 환산점수를 적용합니다."}
                </p>
              </div>

              {isAutoCareerAchievementGradeMode ? (
                <div className="rounded-[22px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-700">
                  테스트셋 성적 입력 페이지의 각 과목 행에 저장된 A비율, B비율, C비율을 사용합니다. A 과목은 1등급, B 과목은 A비율+(A비율+B비율)/100, C 과목은 A비율+B비율+(A비율+B비율+C비율)/100 에 해당하는 석차등급으로 행별 계산됩니다.
                </div>
              ) : null}

              {isAutoCareerAchievementGradeMode ? (
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    <div className="font-semibold text-slate-800">성취도 A</div>
                    <div className="mt-1">행별 1등급 고정</div>
                  </div>
                  <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    <div className="font-semibold text-slate-800">성취도 B</div>
                    <div className="mt-1">각 과목 행의 A비율/B비율로 자동 계산</div>
                  </div>
                  <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    <div className="font-semibold text-slate-800">성취도 C</div>
                    <div className="mt-1">각 과목 행의 A비율/B비율/C비율로 자동 계산</div>
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-3">
                  {(["A", "B", "C"] as const).map((level) => (
                    <div key={level} className="space-y-2">
                      <label className="text-sm font-semibold text-slate-700">
                        {careerAchievementScoreMode === "direct_score"
                          ? `성취도 ${level}`
                          : `성취도 ${level} 대응 등급`}
                      </label>
                      <NumberField
                        value={
                          careerAchievementScoreMode === "direct_score"
                            ? careerAchievementScores[level] ?? ""
                            : resolvedCareerAchievementGradeInputs[level] ?? ""
                        }
                        onChange={(value) =>
                          setCareerAchievementScores((prev) => ({
                            ...prev,
                            [level]: value,
                          }))
                        }
                        placeholder={
                          careerAchievementScoreMode === "direct_score"
                            ? "점수"
                            : "등급"
                        }
                        disabled={isCareerAchievementInputDisabled}
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">
                    성취도 환산식 이름
                  </label>
                  <TextField
                    value={careerAchievementFormulaName}
                    onChange={setCareerAchievementFormulaName}
                    placeholder="예: 진로선택/전문교과 성취도 환산식"
                    disabled={isCareerAchievementInputDisabled}
                  />
                </div>

                <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  {careerAchievementScoreMode === "direct_score"
                    ? "자동 계산은 A/B/C 점수 입력값을 사용하며, 이 영역은 대학별 기준 설명과 저장용 메모를 겸합니다."
                    : isAutoCareerAchievementGradeMode
                    ? "자동 계산은 테스트셋 성적 입력에 저장된 과목별 A비율/B비율/C비율을 이용해 각 과목의 대응 등급을 산출한 뒤 환산점수를 적용합니다. 이 영역에는 계산 로직 설명을 저장할 수 있습니다."
                    : "자동 계산은 A/B/C 입력칸의 등급값과 아래 성취도 비율법 등급표의 환산점수를 사용하며, 이 영역은 계산 로직 설명과 저장용 메모를 겸합니다."}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">
                  성취도 환산식 계산 입력
                </label>
                <textarea
                  value={careerAchievementFormulaBody}
                  onChange={(event) =>
                    setCareerAchievementFormulaBody(event.target.value)
                  }
                  rows={5}
                  disabled={isCareerAchievementInputDisabled}
                  className={`w-full rounded-[24px] border px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:ring-2 ${
                    isCareerAchievementInputDisabled
                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                      : "border-slate-200 bg-white text-slate-700 focus:border-slate-400 focus:ring-slate-200"
                  }`}
                  placeholder={
                    careerAchievementScoreMode === "direct_score"
                      ? "예: A=100, B=85, C=70 / 또는 대학이 제시한 진로선택·전문교과 환산 기준 입력"
                      : isAutoCareerAchievementGradeMode
                      ? DEFAULT_CAREER_ACHIEVEMENT_AUTO_FORMULA_BODY
                      : "예: A=1등급, B=2등급, C=4등급 / 또는 대학이 제시한 성취도 비율법 설명 입력"
                  }
                />
              </div>
            </div>
          </SectionCard>


          <SectionCard
            title="공통/일반선택과목 계산식 입력"
            description="스위치 설정에 따른 기본 계산식을 표시합니다. 다른 계산 방식을 반영해야 하는 경우 적용 스위치를 켜고 계산식 상세를 직접 입력하면 해당 식으로 공통/일반선택 반영점수를 계산합니다."
            right={
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-slate-600">적용</span>
                <ToggleSwitch
                  checked={applyCustomCommonFormula}
                  onChange={setApplyCustomCommonFormula}
                />
              </div>
            }
          >
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_260px]">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700">
                    계산식 요약
                  </label>
                  <TextField
                    value={`${
                      subjectCalculationMode === "integrated"
                        ? `통합 선발형 / ${integratedSelectionModeLabel} / `
                        : "분리 합산형 / "
                    }${commonAutoFormulaSummary} / ${
                      applyConvertedScore ? "환산점수표 적용" : "등급 직접 반영"
                    }`}
                    onChange={() => {}}
                    disabled
                  />
                </div>

                <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  {applyCustomCommonFormula ? (
                    <>
                      현재 모드: 직접 입력한 계산식을 공통/일반선택 반영점수 계산에
                      적용합니다.
                    </>
                  ) : (
                    <>
                      현재 모드: 스위치 조합에 따라 생성된 기본 계산식을 그대로
                      사용합니다.
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">
                  계산식 상세
                </label>
                <textarea
                  value={
                    applyCustomCommonFormula
                      ? commonCustomFormulaBody
                      : commonAutoFormulaBody
                  }
                  onChange={(event) =>
                    setCommonCustomFormulaBody(event.target.value)
                  }
                  rows={5}
                  disabled={!applyCustomCommonFormula}
                  className={`w-full rounded-[24px] border px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:ring-2 ${
                    !applyCustomCommonFormula
                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500"
                      : "border-slate-200 bg-white text-slate-700 focus:border-slate-400 focus:ring-slate-200"
                  }`}
                  placeholder={commonAutoFormulaBody}
                />
              </div>

              <p className="text-xs leading-6 text-slate-500">
                기본 계산식은 현재 스위치 조합에 따라 자동 표시됩니다. 직접 입력
                시 사용 가능 항목: 기본 공통과목 반영점수, 반영 과목별 등급 합,
                반영 과목별 환산점수 합, 반영 과목 수, 반영 과목별 학점 합,
                반영 과목별 이수단위 합, 이수학점 합, 반영 교과의 이수단위 합,
                반영 과목별 (등급 × 학점)
                합, 반영 과목별 (환산점수 × 학점) 합, 교과별 가중 평균등급 합계,
                교과별 가중 평균 환산점수 합계, 교과별 학점 가중 평균등급 합계,
                교과별 학점 가중 평균 환산점수 합계 / 사칙연산(+, -, *, /) 및
                괄호 사용 가능
              </p>

              {!isCommonCustomFormulaValid ? (
                <div className="rounded-[20px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  공통/일반선택과목 계산식 상세 형식이 올바르지 않습니다. 지원
                  항목과 사칙연산만 사용해 주세요.
                </div>
              ) : null}
            </div>
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard
            title="테스트 성적 연결 상태"
            description="test-score 페이지에 저장된 최신 테스트셋 정보를 표시합니다."
          >
            <div className="space-y-4">
              <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-500">
                    로딩 상태
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {loadingTestScore ? "불러오는 중" : "완료"}
                  </span>
                </div>
                <div className="mt-3 h-px bg-slate-200" />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-500">
                    테스트셋명
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {testSetName || "-"}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-500">
                    입력 과목 수
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {filledTestRows.length}건
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-500">
                    공통 선별 과목 수
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {selectedCommonRows.length}건
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-500">
                    {subjectCalculationMode === "integrated"
                      ? "통합 선발 진로·전문교과 수"
                      : "진로/전문교과 선별 과목 수"}
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {subjectCalculationMode === "integrated"
                      ? selectedCareerRows.length
                      : selectedCareerRows.length}
                    건
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-500">
                    출결 데이터
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {testAttendance ? "있음" : "없음"}
                  </span>
                </div>
              </div>

              {testScoreMessage ? (
                <div className="rounded-[20px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  {testScoreMessage}
                </div>
              ) : null}

              <Link
                href="/admin/university-conversion/test-score"
                className="inline-flex h-11 w-full items-center justify-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
              >
                테스트 성적 수정하기
              </Link>
            </div>
          </SectionCard>

          <SectionCard
            title="등급별 환산점수 설정"
            description="환산점수 적용 ON일 때 과목별 등급을 점수로 변환하는 등급별 환산점수표입니다."
            right={
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-slate-600">
                  환산점수 적용
                </span>
                <ToggleSwitch
                  checked={applyConvertedScore}
                  onChange={setApplyConvertedScore}
                />
              </div>
            }
          >
            <div className="space-y-3">
              <div className="grid grid-cols-[1.4fr_1fr] gap-3 border-b border-slate-200 pb-2 text-sm font-semibold text-slate-700">
                <div>등급</div>
                <div>환산 점수</div>
              </div>

              {gradeLevels.map((grade) => (
                <div key={grade} className="grid grid-cols-[1.4fr_1fr] gap-3">
                  <div className="flex items-center rounded-full border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700">
                    {grade}등급
                  </div>

                  <NumberField
                    value={gradeScoreMap[grade] ?? ""}
                    onChange={(value) =>
                      setGradeScoreMap((prev) => ({
                        ...prev,
                        [grade]: value,
                      }))
                    }
                    placeholder="점수"
                    disabled={!applyConvertedScore}
                  />
                </div>
              ))}
            </div>
          </SectionCard>

<SectionCard
  title="출결 반영 설정"
  description="출결을 반영하는 대학에만 ON으로 전환합니다. OFF일 때는 출결 점수 입력이 비활성화됩니다. 출결 반영점수는 결석 + (지각 + 조퇴 + 결과) / 3 으로 계산한 결석일수에 해당하는 반영 점수를 그대로 사용하며, 최종 반영 비율/가산 방식은 환산 계산식 입력에서 계산합니다."
  right={
    <div className="flex items-center gap-3">
      <span className="text-sm font-medium text-slate-600">
        출결 반영여부
      </span>
      <ToggleSwitch
        checked={includeAttendance}
        onChange={setIncludeAttendance}
      />
    </div>
  }
>
  <div className="space-y-3">
    <div className="rounded-[20px] border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-700">
      <div className="font-semibold">계산식</div>
      <div className="mt-1">
        결석일수 = 결석 + (지각 + 조퇴 + 결과) / 3
      </div>
    </div>

    <div className="grid grid-cols-[1.4fr_1fr] gap-3 border-b border-slate-200 pb-2 text-sm font-semibold text-slate-700">
      <div>결석일수</div>
      <div>반영 점수</div>
    </div>

    {attendanceRows.map((row, index) => (
      <div key={row.id} className="grid grid-cols-[1.4fr_1fr] gap-3">
        {row.labelType === "fixed" ? (
          <div className="flex items-center rounded-full border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700">
            {row.label}
          </div>
        ) : row.labelType === "range" ? (
          <div className="space-y-2">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
              <div className="flex h-11 items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700">
                ~
              </div>
              <NumberField
                value={row.upper ?? ""}
                onChange={(value) =>
                  setAttendanceRows((prev) =>
                    prev.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, upper: value } : item
                    )
                  )
                }
                placeholder="일수"
                disabled={!includeAttendance}
              />
              <div className="flex h-11 items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700">
                일
              </div>
            </div>
            <div className="px-3 text-xs font-medium text-slate-500">
              {getAttendanceDisplayLabel(row, index, attendanceRows)}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <NumberField
                value={row.lower ?? ""}
                onChange={(value) =>
                  setAttendanceRows((prev) =>
                    prev.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, lower: value } : item
                    )
                  )
                }
                placeholder="일수"
                disabled={!includeAttendance}
              />
              <div className="flex h-11 items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700">
                일 이상
              </div>
            </div>
            <div className="px-3 text-xs font-medium text-slate-500">
              {getAttendanceDisplayLabel(row, index, attendanceRows)}
            </div>
          </div>
        )}

        <NumberField
          value={row.score}
          onChange={(value) =>
            setAttendanceRows((prev) =>
              prev.map((item, itemIndex) =>
                itemIndex === index ? { ...item, score: value } : item
              )
            )
          }
          placeholder="점수"
          disabled={!includeAttendance}
        />
      </div>
    ))}
  </div>
</SectionCard>

          <SectionCard
            title="성취도 비율법 등급 점수 설정"
            description="성취도 비율법 등급표를 사용할 때 등급별 비율은 고정값으로 적용되고, 각 등급의 환산점수를 입력합니다. 성취도 A/B/C 입력칸의 등급값과 매칭되는 행의 환산점수를 적용합니다."
            right={
              <ActionChip
                tone={
                  careerAchievementScoreMode === "ratio_grade" ? "blue" : "slate"
                }
              >
                {careerAchievementScoreMode === "ratio_grade"
                  ? "성취도 비율법 등급표 적용 중"
                  : "직접 점수 입력 모드"}
              </ActionChip>
            }
          >
            <div className="space-y-3">
              <div className="grid grid-cols-[1fr_1.4fr_1fr] gap-3 border-b border-slate-200 pb-2 text-sm font-semibold text-slate-700">
                <div>등급</div>
                <div>비율</div>
                <div>환산점수</div>
              </div>

              {achievementRatioScoreRows.map((row, index) => (
                <div
                  key={`achievement-ratio-${row.grade}`}
                  className="grid grid-cols-[1fr_1.4fr_1fr] gap-3"
                >
                  <div className="flex items-center rounded-full border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700">
                    {row.grade}등급
                  </div>

                  <div className="flex items-center rounded-full border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700">
                    {row.ratio || "-"}
                  </div>

                  <NumberField
                    value={row.score}
                    onChange={(value) =>
                      setAchievementRatioScoreRows((prev) =>
                        prev.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, score: value } : item
                        )
                      )
                    }
                    placeholder="환산점수"
                    disabled={careerAchievementScoreMode !== "ratio_grade"}
                  />
                </div>
              ))}

              <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-600">
                성취도 비율법 등급표 적용 모드에서는 등급별 비율은 고정값으로 사용되며, 성취도 A/B/C 입력칸에 등급을 입력하면 해당 등급 행의 환산점수를 성취도 점수로 사용합니다.
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="환산 성적 요약"
            description="확정된 설정에 따라 test-score 데이터를 계산한 결과입니다."
            right={
              <div className="flex flex-wrap items-center gap-2">
                <ActionChip tone="blue">
                  {testSetName ? `기준: ${testSetName}` : "기준 데이터 없음"}
                </ActionChip>
                <ActionChip
                  tone={
                    subjectCalculationMode === "integrated" ? "blue" : "slate"
                  }
                >
                  {subjectCalculationMode === "integrated"
                    ? `진로·전문교과: 통합 선발 / ${integratedSelectionModeLabel}`
                    : "진로·전문교과: 분리 합산"}
                </ActionChip>
              </div>
            }
          >
            <div className="space-y-3">
              {conversionScoreSummary.map((item) => (
                <div
                  key={item.label}
                  className={`rounded-[22px] border px-4 py-4 ${
                    item.tone === "blue"
                      ? "border-blue-200 bg-blue-50"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="text-[15px] font-semibold text-slate-700">
                      {item.label}
                    </div>
                    <div
                      className={`text-[22px] font-bold tracking-tight ${
                        item.tone === "blue"
                          ? "text-blue-700"
                          : "text-slate-900"
                      }`}
                    >
                      {item.value}
                    </div>
                  </div>
                  {item.helper ? (
                    <div className="mt-1 text-xs font-medium text-slate-500">
                      {item.helper}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </SectionCard>

          <div className="mx-auto w-full max-w-3xl">
            <ScoreTableUploadSection
              ruleId={isEditMode ? editingRuleId || null : null}
              targetValues={targetValues}
              disabled={
                isSaving ||
                !editingRuleId ||
                !targetValues.region ||
                !targetValues.university ||
                !targetValues.admissionType
              }
              onUploaded={(result) => {
                setSaveMessage({
                  type: "success",
                  text: `${result.importedRowCount}개 행 점수표를 업로드했고 현재 규칙 대상 모집단위에 연결했습니다.`,
                });
                setRuleDetailReloadToken((prev) => prev + 1);
              }}
            />
          </div>
        </div>
      </div>

      <SectionCard
        title="환산 계산식 입력"
        description={`분리 합산형 기본 계산식은 "${DEFAULT_SEPARATE_FORMULA_BODY}" 이고, 통합 선발형 기본 계산식은 "${DEFAULT_INTEGRATED_FORMULA_BODY}" 입니다.`}
      >
        <div className="space-y-3">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">
              계산식 상세
            </label>
            <textarea
              value={formulaBody}
              onChange={(event) => setFormulaBody(event.target.value)}
              rows={5}
              className="w-full rounded-[24px] border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
              placeholder={getDefaultFormulaBody(subjectCalculationMode)}
            />
          </div>

          <p className="text-xs leading-6 text-slate-500">
            사용 가능 항목: 통합 교과 반영점수, 통합 반영점수, 공통/일반선택
            반영점수, 공통교과 반영점수, 공통과목 반영점수, 진로선택/전문교과
            반영점수, 진로선택 반영점수, 전문교과 반영점수, 출결 반영점수,
            이수학점 합(= 반영 교과의 이수단위 합) / 일반 표기와 {"{토큰}"}
            표기 모두 지원 / 사칙연산(+, -, *, /) 및 괄호 사용 가능
          </p>

          <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-600">
            예시 1: 통합 교과 반영점수 + 출결 반영점수
            <br />
            예시 2: ({`{공통/일반선택 반영점수}`} * 0.6) + ({`{진로선택/전문교과 반영점수}`} * 0.4) + {`{출결 반영점수}`}
            <br />
            예시 3: 공통교과 반영점수 + 진로선택 반영점수 + 출결 반영점수
            <br />
            예시 4: (통합 교과 반영점수 / 이수학점 합) * 100
          </div>

          {!isFormulaValid ? (
            <div className="rounded-[20px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              계산식 상세 형식이 올바르지 않습니다. 지원 토큰과 사칙연산만
              사용해 주세요.
            </div>
          ) : null}
        </div>
      </SectionCard>

      {saveMessage ? (
        <div
          className={`rounded-[24px] border px-6 py-4 text-sm font-medium ${
            saveMessage.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {saveMessage.text}
        </div>
      ) : null}

      <footer className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={resetFormInputs}
          disabled={isSaving}
          className={`inline-flex h-11 items-center justify-center rounded-full border px-5 text-sm font-semibold transition ${
            isSaving
              ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
              : "border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 hover:bg-rose-100"
          }`}
        >
          초기화
        </button>

        <button
          type="button"
          onClick={() => void handleSave("draft")}
          disabled={isSaving}
          className={`inline-flex h-11 items-center justify-center rounded-full border px-5 text-sm font-semibold transition ${
            isSaving
              ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
              : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          {savingAction === "draft" ? "임시저장 중..." : "임시저장"}
        </button>

        <button
          type="button"
          onClick={() => void handleSave("review")}
          disabled={isSaving}
          className={`inline-flex h-11 items-center justify-center rounded-full border px-5 text-sm font-semibold transition ${
            isSaving
              ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
              : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          {savingAction === "review" ? "검수요청 중..." : "검수요청"}
        </button>

        <button
          type="button"
          onClick={() => void handleSave("activate")}
          disabled={!canActivateSave || isSaving}
          className={`inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold text-white transition ${
            !canActivateSave || isSaving
              ? "cursor-not-allowed bg-slate-300"
              : "bg-slate-900 hover:bg-slate-800"
          }`}
        >
          {savingAction === "activate"
            ? isEditMode
              ? "재활성화 저장 중..."
              : "활성화 저장 중..."
            : isEditMode
            ? "수정 후 다시 활성화"
            : "활성화 저장"}
        </button>
      </footer>
    </PageShell>
  );
}

export default UniversityConversionPageContent;
