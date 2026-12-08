import { NextRequest, NextResponse } from "next/server";
import {
  EntitlementFeatureCode,
  EntitlementStatus,
  Prisma,
  SupportLevel,
  UniversityConversionRuleStatus,
} from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/getCurrentUser";
import { getSupportLevelLabel } from "@/lib/student/support-level";
import { calculateUniversityConversionSummaryFromTestSet } from "@/lib/university-conversion/calculate-rule-summary";

const UNIVERSITY_CONVERSION_ANALYSIS_CACHE_VERSION = "FINAL_SCORE_V13";

type SummaryField = { label: string; value: string };

type YearTableRow = {
  year: string;
  recruitmentCount: string;
  applicantCount: string;
  competitionRate: string;
  additionalPassCount: string;
  minSatisfiedRate: string;
  minSatisfiedCount: string;
  actualCompetitionRate: string;
  score50: string;
  score70: string;
  converted50: string;
  converted70: string;
};

type ChartSeries = { name: string; data: (number | null)[] };

type ComprehensiveCompetencyChartItem = {
  key: "academic" | "career" | "community";
  label: string;
  description: string;
  universityRatioPercent: number;
  questionCount: number;
  userRawScore: number | null;
  userConvertedScore: number | null;
  userScore: number | null;
  userMaxScore: number | null;
  userPercent: number | null;
  weightedPercent: number | null;
};

type ComprehensiveCompetencyChartBlock = {
  title: string;
  subtitle: string;
  locked: boolean;
  items: ComprehensiveCompetencyChartItem[];
  totalScore: number | null;
  totalMaxScore: number | null;
  labels: string[];
  series: ChartSeries[];
};

type DetailItem = {
  id: string;
  identity: {
    region: string;
    universityName: string;
    admissionType: string;
    admissionName: string;
    track: string;
    collegeName: string;
    recruitmentUnit: string;
  };
  recruitmentCount2027: {
    label: string;
    shortLabel: string;
    raw: string | null;
    display: string;
  };
  summaryFields: SummaryField[];
  yearTable: {
    columns: string[];
    rows: YearTableRow[];
  };
  charts: {
    competitionRate: {
      title: string;
      labels: string[];
      series: ChartSeries[];
    };
    scoreTrend: {
      title: string;
      labels: string[];
      series: ChartSeries[];
    };
    comprehensiveCompetency?: ComprehensiveCompetencyChartBlock | null;
  };
  premium: {
    locked: boolean;
    title: string;
    items: {
      label: string;
      description?: string;
      locked: boolean;
    }[];
    saveAction?: {
      label: string;
    };
  };
};

type RuleTargetScope = {
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
};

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

type ComprehensiveRatioTargetScope = {
  region: string;
  universityName: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
};

type ComprehensiveRatioCandidate = {
  id: string;
  updatedAt: Date;
  admissionYear: number;
  region: string;
  universityName: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
  academicCompetencyRatio: number;
  academicCompetencyDescription: string | null;
  careerCompetencyRatio: number;
  careerCompetencyDescription: string | null;
  communityCompetencyRatio: number;
  communityCompetencyDescription: string | null;
};

type HakjongAnswerRow = {
  questionId: string;
  displayOrder: number;
  earnedScore: number;
  domainSnapshot: string;
};

type HakjongSubmissionForChart = {
  id: string;
  version: string;
  totalQuestionCount: number;
  completedAt: Date | null;
  updatedAt: Date;
  answers: HakjongAnswerRow[];
};

type StudentGradeRow = {
  schoolYear: number | null;
  semester: number | null;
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
  enrolledStudentCount: number | null;
  achievementARatio: number | null;
  achievementBRatio: number | null;
  achievementCRatio: number | null;
};

type UniversityComprehensiveRatioFindManyArgs = {
  where: {
    isActive: boolean;
    admissionYear?: number;
    region?: string;
    universityName?: string;
    admissionType?: string;
    admissionName?: string;
  };
  select: {
    id: true;
    updatedAt: true;
    admissionYear: true;
    region: true;
    universityName: true;
    admissionType: true;
    admissionName: true;
    track: true;
    collegeName: true;
    recruitmentUnit: true;
    academicCompetencyRatio: true;
    academicCompetencyDescription: true;
    careerCompetencyRatio: true;
    careerCompetencyDescription: true;
    communityCompetencyRatio: true;
    communityCompetencyDescription: true;
  };
};

type UniversityComprehensiveRatioDelegate = {
  findMany: (
    args: UniversityComprehensiveRatioFindManyArgs,
  ) => Promise<ComprehensiveRatioCandidate[]>;
};

type StudentAttendanceRow = {
  includeAttendance: boolean;
  absence: number | null;
  lateness: number | null;
  earlyLeave: number | null;
  outing: number | null;
  updatedAt: Date;
};

type CalculateUniversityConversionInput = Parameters<
  typeof calculateUniversityConversionSummaryFromTestSet
>[0];

type CalculateUniversityConversionPayload =
  CalculateUniversityConversionInput["payload"];

type ScoreTableBindingPayload = NonNullable<
  CalculateUniversityConversionPayload["scoreTableBinding"]
>;
type ScoreTableRowPayload = NonNullable<
  CalculateUniversityConversionPayload["scoreTableRows"]
>[number];

type ScoreTableRowRecord = {
  minScore?: string | number | null;
  maxScore?: string | number | null;
  finalGrade?: string | number | null;
  score1000?: string | number | null;
  score700?: string | number | null;
  score400?: string | number | null;
  score200?: string | number | null;
  score150?: string | number | null;
  sortOrder?: string | number | null;
};

type HydratedCalculateUniversityConversionPayload =
  CalculateUniversityConversionPayload & {
    scoreTableBinding: ScoreTableBindingPayload;
    scoreTableRows: ScoreTableRowPayload[];
  };

const RULE_SPECIFICITY_PRIORITY_KEYS = [
  "recruitmentUnit",
  "collegeName",
  "admissionName",
  "track",
] as const;

const COMPREHENSIVE_RATIO_SPECIFICITY_PRIORITY_KEYS = [
  "recruitmentUnit",
  "collegeName",
  "admissionName",
  "track",
] as const;

function toStringValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function toDisplayText(value: unknown): string {
  const text = toStringValue(value);
  return text || "-";
}

function toNumber(value: string | number | null | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (!value) return null;

  const parsed = Number(
    String(value).replace(/,/g, "").replace(/[^0-9.\-]/g, "").trim(),
  );

  return Number.isFinite(parsed) ? parsed : null;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function toFixedScore(value: number | null | undefined): string {
  if (value === null || value === undefined) return "-";
  if (!Number.isFinite(value)) return "-";
  return value.toFixed(2);
}

function toPercentValue(value: number | null | undefined): number {
  if (value == null || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Number(value)));
}

function normalizeComprehensiveRatioValue(value: number | null | undefined): number {
  if (value == null || !Number.isFinite(value)) return 0;
  return Math.max(0, Number(value));
}

function buildNormalizedComprehensiveRatioSet(
  ratio: ComprehensiveRatioCandidate | null,
): {
  academic: number;
  career: number;
  community: number;
  rawTotal: number;
  normalizedTotal: number;
  wasNormalized: boolean;
} {
  const academic = normalizeComprehensiveRatioValue(ratio?.academicCompetencyRatio);
  const career = normalizeComprehensiveRatioValue(ratio?.careerCompetencyRatio);
  const community = normalizeComprehensiveRatioValue(ratio?.communityCompetencyRatio);

  const rawTotal = academic + career + community;

  if (rawTotal <= 0) {
    return {
      academic: 0,
      career: 0,
      community: 0,
      rawTotal: 0,
      normalizedTotal: 0,
      wasNormalized: false,
    };
  }

  if (Math.abs(rawTotal - 100) < 0.01) {
    return {
      academic: Number(academic.toFixed(2)),
      career: Number(career.toFixed(2)),
      community: Number(community.toFixed(2)),
      rawTotal,
      normalizedTotal: Number(rawTotal.toFixed(2)),
      wasNormalized: false,
    };
  }

  return {
    academic: Number(((academic / rawTotal) * 100).toFixed(2)),
    career: Number(((career / rawTotal) * 100).toFixed(2)),
    community: Number(((community / rawTotal) * 100).toFixed(2)),
    rawTotal,
    normalizedTotal: 100,
    wasNormalized: true,
  };
}

function rebalanceWeightedPercentItems<T extends { weightedPercent: number | null }>(items: T[]): T[] {
  const total = items.reduce((sum, item) => {
    const value = item.weightedPercent;
    return sum + (value != null && Number.isFinite(value) ? value : 0);
  }, 0);

  if (total <= 100.000001) {
    return items;
  }

  const scale = 100 / total;
  const weightedIndexes = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.weightedPercent != null && Number.isFinite(item.weightedPercent));

  if (weightedIndexes.length === 0) {
    return items;
  }

  let accumulated = 0;

  return items.map((item, index) => {
    const value = item.weightedPercent;

    if (value == null || !Number.isFinite(value)) {
      return item;
    }

    const currentPosition = weightedIndexes.findIndex((entry) => entry.index == index);
    const isLastWeighted = currentPosition == weightedIndexes.length - 1;

    const nextValue = isLastWeighted
      ? Number(Math.max(0, 100 - accumulated).toFixed(2))
      : Number((value * scale).toFixed(2));

    accumulated = Number((accumulated + nextValue).toFixed(2));

    return {
      ...item,
      weightedPercent: nextValue,
    };
  });
}

function matchesComprehensiveAdmissionContext(
  candidateAdmissionType: string | null | undefined,
  candidateAdmissionName: string | null | undefined,
  targetAdmissionType: string | null | undefined,
  targetAdmissionName: string | null | undefined,
): boolean {
  const candidateAdmissionTypeText = normalizeCompareText(candidateAdmissionType);
  const targetAdmissionTypeText = normalizeCompareText(targetAdmissionType);

  if (!candidateAdmissionTypeText) {
    return true;
  }

  if (candidateAdmissionTypeText === targetAdmissionTypeText) {
    return true;
  }

  const candidateIsComprehensive = isComprehensiveAdmission(
    candidateAdmissionType,
    candidateAdmissionName,
  );
  const targetIsComprehensive = isComprehensiveAdmission(
    targetAdmissionType,
    targetAdmissionName,
  );

  if (!candidateIsComprehensive || !targetIsComprehensive) {
    return false;
  }

  const candidateAdmissionNameText = normalizeCompareText(candidateAdmissionName);
  const targetAdmissionNameText = normalizeCompareText(targetAdmissionName);

  if (!candidateAdmissionNameText) {
    return true;
  }

  return candidateAdmissionNameText === targetAdmissionNameText;
}

function extractCalculatedScore(summary: unknown): number | null {
  if (!summary || typeof summary !== "object") return null;

  const record = summary as Record<string, unknown>;
  const finalScoreValue = record.finalScore;
  const convertedScoreValue = record.convertedScore;
  const totalScoreValue = record.totalScore;

  return (
    toFiniteNumber(finalScoreValue) ??
    toNumber(
      typeof finalScoreValue === "string" || typeof finalScoreValue === "number"
        ? finalScoreValue
        : null,
    ) ??
    toFiniteNumber(convertedScoreValue) ??
    toNumber(
      typeof convertedScoreValue === "string" ||
        typeof convertedScoreValue === "number"
        ? convertedScoreValue
        : null,
    ) ??
    toFiniteNumber(totalScoreValue) ??
    toNumber(
      typeof totalScoreValue === "string" || typeof totalScoreValue === "number"
        ? totalScoreValue
        : null,
    )
  );
}

function buildSummaryFields(row: {
  admissionMethod: string | null;
  studentRecordReflection: string | null;
  minimumAcademicRequirement: string | null;
  applicationPeriod: string | null;
  firstRoundAnnouncement: string | null;
  interviewOrEssayDate: string | null;
  finalAnnouncement: string | null;
  admissionSpecialNotes: string | null;
  comprehensiveTotalScoreDisplay?: string;
}): SummaryField[] {
  const fields: SummaryField[] = [];

  if (row.comprehensiveTotalScoreDisplay !== undefined) {
    fields.push({ label: "총점", value: row.comprehensiveTotalScoreDisplay });
  }

  fields.push(
    { label: "전형방법", value: toDisplayText(row.admissionMethod) },
    { label: "학생부반영", value: toDisplayText(row.studentRecordReflection) },
    { label: "최저학력기준", value: toDisplayText(row.minimumAcademicRequirement) },
    { label: "원서접수", value: toDisplayText(row.applicationPeriod) },
    { label: "1차합격", value: toDisplayText(row.firstRoundAnnouncement) },
    { label: "논술/면접", value: toDisplayText(row.interviewOrEssayDate) },
    { label: "최종합격", value: toDisplayText(row.finalAnnouncement) },
    { label: "전형특기사항", value: toDisplayText(row.admissionSpecialNotes) },
  );

  return fields;
}

function buildYearTableRows(row: {
  year26RecruitmentCountRaw: string | null;
  year26ApplicantCountRaw: string | null;
  year26CompetitionRateRaw: string | null;
  year26AdditionalPassCountRaw: string | null;
  year26MinSatisfiedRateRaw: string | null;
  year26MinSatisfiedCountRaw: string | null;
  year26ActualCompetitionRateRaw: string | null;
  year26Score50Raw: string | null;
  year26Score70Raw: string | null;
  year26Converted50Raw: string | null;
  year26Converted70Raw: string | null;
  year25RecruitmentCountRaw: string | null;
  year25ApplicantCountRaw: string | null;
  year25CompetitionRateRaw: string | null;
  year25AdditionalPassCountRaw: string | null;
  year25MinSatisfiedRateRaw: string | null;
  year25MinSatisfiedCountRaw: string | null;
  year25ActualCompetitionRateRaw: string | null;
  year25Score50Raw: string | null;
  year25Score70Raw: string | null;
  year25Converted50Raw: string | null;
  year25Converted70Raw: string | null;
  year24RecruitmentCountRaw: string | null;
  year24ApplicantCountRaw: string | null;
  year24CompetitionRateRaw: string | null;
  year24AdditionalPassCountRaw: string | null;
  year24MinSatisfiedRateRaw: string | null;
  year24MinSatisfiedCountRaw: string | null;
  year24ActualCompetitionRateRaw: string | null;
  year24Score50Raw: string | null;
  year24Score70Raw: string | null;
  year24Converted50Raw: string | null;
  year24Converted70Raw: string | null;
}): YearTableRow[] {
  return [
    {
      year: "2026",
      recruitmentCount: toDisplayText(row.year26RecruitmentCountRaw),
      applicantCount: toDisplayText(row.year26ApplicantCountRaw),
      competitionRate: toDisplayText(row.year26CompetitionRateRaw),
      additionalPassCount: toDisplayText(row.year26AdditionalPassCountRaw),
      minSatisfiedRate: toDisplayText(row.year26MinSatisfiedRateRaw),
      minSatisfiedCount: toDisplayText(row.year26MinSatisfiedCountRaw),
      actualCompetitionRate: toDisplayText(row.year26ActualCompetitionRateRaw),
      score50: toDisplayText(row.year26Score50Raw),
      score70: toDisplayText(row.year26Score70Raw),
      converted50: toDisplayText(row.year26Converted50Raw),
      converted70: toDisplayText(row.year26Converted70Raw),
    },
    {
      year: "2025",
      recruitmentCount: toDisplayText(row.year25RecruitmentCountRaw),
      applicantCount: toDisplayText(row.year25ApplicantCountRaw),
      competitionRate: toDisplayText(row.year25CompetitionRateRaw),
      additionalPassCount: toDisplayText(row.year25AdditionalPassCountRaw),
      minSatisfiedRate: toDisplayText(row.year25MinSatisfiedRateRaw),
      minSatisfiedCount: toDisplayText(row.year25MinSatisfiedCountRaw),
      actualCompetitionRate: toDisplayText(row.year25ActualCompetitionRateRaw),
      score50: toDisplayText(row.year25Score50Raw),
      score70: toDisplayText(row.year25Score70Raw),
      converted50: toDisplayText(row.year25Converted50Raw),
      converted70: toDisplayText(row.year25Converted70Raw),
    },
    {
      year: "2024",
      recruitmentCount: toDisplayText(row.year24RecruitmentCountRaw),
      applicantCount: toDisplayText(row.year24ApplicantCountRaw),
      competitionRate: toDisplayText(row.year24CompetitionRateRaw),
      additionalPassCount: toDisplayText(row.year24AdditionalPassCountRaw),
      minSatisfiedRate: toDisplayText(row.year24MinSatisfiedRateRaw),
      minSatisfiedCount: toDisplayText(row.year24MinSatisfiedCountRaw),
      actualCompetitionRate: toDisplayText(row.year24ActualCompetitionRateRaw),
      score50: toDisplayText(row.year24Score50Raw),
      score70: toDisplayText(row.year24Score70Raw),
      converted50: toDisplayText(row.year24Converted50Raw),
      converted70: toDisplayText(row.year24Converted70Raw),
    },
  ];
}

function buildBaseCharts(
  yearRows: YearTableRow[],
  currentHeadcountRaw: string | null,
): DetailItem["charts"] {
  const graphRows = [...yearRows].sort((a, b) => Number(a.year) - Number(b.year));

  return {
    competitionRate: {
      title: "경쟁률 추이",
      labels: ["2024", "2025", "2026", "2027"],
      series: [
        {
          name: "모집인원",
          data: [
            toNumber(graphRows[0]?.recruitmentCount),
            toNumber(graphRows[1]?.recruitmentCount),
            toNumber(graphRows[2]?.recruitmentCount),
            toNumber(currentHeadcountRaw),
          ],
        },
        {
          name: "경쟁률",
          data: [
            toNumber(graphRows[0]?.competitionRate),
            toNumber(graphRows[1]?.competitionRate),
            toNumber(graphRows[2]?.competitionRate),
            null,
          ],
        },
      ],
    },
    scoreTrend: {
      title: "점수 추이",
      labels: graphRows.map((r) => r.year),
      series: [
        {
          name: "성적70%",
          data: graphRows.map((r) => toNumber(r.score70)),
        },
        {
          name: "환산70%",
          data: graphRows.map((r) => toNumber(r.converted70)),
        },
      ],
    },
    comprehensiveCompetency: null,
  };
}

function hasText(value: unknown): boolean {
  return toStringValue(value).length > 0;
}

function normalizeCompareText(value: unknown): string {
  return toStringValue(value).replace(/\s+/g, "").toLowerCase();
}

const REGION_ALIAS_GROUPS = [
  { canonical: "강원제주", members: ["강원", "제주"] },
  { canonical: "광주전남", members: ["광주", "전남"] },
  { canonical: "대구경북", members: ["대구", "경북"] },
  { canonical: "부산울산경남", members: ["부산", "울산", "경남"] },
  { canonical: "대전세종충남", members: ["대전", "세종", "충남"] },
  { canonical: "인천경기", members: ["인천", "경기"] },
] as const;

function getRegionAliasGroup(value: unknown) {
  const normalized = normalizeCompareText(value);
  if (!normalized) return null;

  for (const group of REGION_ALIAS_GROUPS) {
    const canonical = normalizeCompareText(group.canonical);
    const members = group.members.map((member) => normalizeCompareText(member));

    if (normalized === canonical || members.includes(normalized)) {
      return {
        canonical,
        canonicalLabel: group.canonical,
        members,
        memberLabels: group.members,
      };
    }
  }

  return null;
}

function matchesRegionWithAlias(a: unknown, b: unknown): boolean {
  const normalizedA = normalizeCompareText(a);
  const normalizedB = normalizeCompareText(b);

  if (!normalizedA || !normalizedB) {
    return normalizedA === normalizedB;
  }

  if (normalizedA === normalizedB) {
    return true;
  }

  const groupA = getRegionAliasGroup(a);
  const groupB = getRegionAliasGroup(b);

  if (!groupA || !groupB) {
    return false;
  }

  if (groupA.canonical !== groupB.canonical) {
    return false;
  }

  const aIsCanonical = normalizedA === groupA.canonical;
  const bIsCanonical = normalizedB === groupB.canonical;

  if (aIsCanonical || bIsCanonical) {
    return true;
  }

  return false;
}

function describeRegionAliasMismatch(a: unknown, b: unknown): string | null {
  const normalizedA = normalizeCompareText(a);
  const normalizedB = normalizeCompareText(b);

  if (matchesRegionWithAlias(a, b)) {
    return null;
  }

  const groupA = getRegionAliasGroup(a);
  const groupB = getRegionAliasGroup(b);

  if (groupA && groupB && groupA.canonical !== groupB.canonical) {
    return `region mismatch: ratio=${toStringValue(a)} / target=${toStringValue(b)} (alias canonical: ${groupA.canonicalLabel} vs ${groupB.canonicalLabel})`;
  }

  if (groupA && !groupB) {
    return `region mismatch: ratio=${toStringValue(a)} / target=${toStringValue(b)} (ratio alias canonical: ${groupA.canonicalLabel})`;
  }

  if (!groupA && groupB) {
    return `region mismatch: ratio=${toStringValue(a)} / target=${toStringValue(b)} (target alias canonical: ${groupB.canonicalLabel})`;
  }

  return `region mismatch: ratio=${toStringValue(a)} / target=${toStringValue(b)}`;
}

function isComprehensiveAdmission(
  admissionType: string | null | undefined,
  admissionName: string | null | undefined,
): boolean {
  const merged = `${toStringValue(admissionType)} ${toStringValue(admissionName)}`.replace(
    /\s+/g,
    "",
  );

  return merged.includes("종합") || merged.includes("학종");
}

function isSchoolRecordAdmission(
  admissionType: string | null | undefined,
  admissionName: string | null | undefined,
): boolean {
  const merged = `${toStringValue(admissionType)} ${toStringValue(admissionName)}`.replace(
    /\s+/g,
    "",
  );

  return merged.includes("교과");
}

function isEssayAdmission(
  admissionType: string | null | undefined,
  admissionName: string | null | undefined,
): boolean {
  const merged = `${toStringValue(admissionType)} ${toStringValue(admissionName)}`.replace(
    /\s+/g,
    "",
  );

  return merged.includes("논술");
}

function matchesRuleAdmissionContext(
  candidateAdmissionType: string | null | undefined,
  candidateAdmissionName: string | null | undefined,
  targetAdmissionType: string | null | undefined,
  targetAdmissionName: string | null | undefined,
): boolean {
  const candidateAdmissionTypeText = normalizeCompareText(candidateAdmissionType);
  const targetAdmissionTypeText = normalizeCompareText(targetAdmissionType);

  if (!candidateAdmissionTypeText) {
    return true;
  }

  if (candidateAdmissionTypeText === targetAdmissionTypeText) {
    return true;
  }

  const candidateIsComprehensive = isComprehensiveAdmission(
    candidateAdmissionType,
    candidateAdmissionName,
  );
  const targetIsComprehensive = isComprehensiveAdmission(
    targetAdmissionType,
    targetAdmissionName,
  );

  if (candidateIsComprehensive && targetIsComprehensive) {
    const candidateAdmissionNameText = normalizeCompareText(candidateAdmissionName);
    const targetAdmissionNameText = normalizeCompareText(targetAdmissionName);

    if (!candidateAdmissionNameText) {
      return true;
    }

    return candidateAdmissionNameText === targetAdmissionNameText;
  }

  const candidateIsSchoolRecord = isSchoolRecordAdmission(
    candidateAdmissionType,
    candidateAdmissionName,
  );
  const targetIsSchoolRecord = isSchoolRecordAdmission(
    targetAdmissionType,
    targetAdmissionName,
  );

  if (candidateIsSchoolRecord && targetIsSchoolRecord) {
    return true;
  }

  return false;
}

function matchesRuleToTarget(rule: RuleCandidate, target: RuleTargetScope): boolean {
  if (!matchesRegionWithAlias(rule.region, target.region)) {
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
      target.admissionName,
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
    hasText(rule[key]) ? 1 : 0,
  );
}

function compareRulesBySpecificity(a: RuleCandidate, b: RuleCandidate): number {
  const tupleA = getRuleSpecificityTuple(a);
  const tupleB = getRuleSpecificityTuple(b);

  for (let i = 0; i < tupleA.length; i += 1) {
    if (tupleA[i] !== tupleB[i]) {
      return tupleB[i] - tupleA[i];
    }
  }

  const updatedAtDiff = b.updatedAt.getTime() - a.updatedAt.getTime();
  if (updatedAtDiff !== 0) return updatedAtDiff;

  return b.version - a.version;
}

function matchesComprehensiveRatioToTarget(
  ratio: ComprehensiveRatioCandidate,
  target: ComprehensiveRatioTargetScope,
): boolean {
  if (!matchesRegionWithAlias(ratio.region, target.region)) {
    return false;
  }

  if (
    normalizeCompareText(ratio.universityName) !==
    normalizeCompareText(target.universityName)
  ) {
    return false;
  }

  if (
    !matchesComprehensiveAdmissionContext(
      ratio.admissionType,
      ratio.admissionName,
      target.admissionType,
      target.admissionName,
    )
  ) {
    return false;
  }

  const effectiveScope = getComprehensiveRatioEffectiveScope(ratio);

  for (const key of COMPREHENSIVE_RATIO_OPTIONAL_SCOPE_KEYS) {
    if (!effectiveScope[key]) {
      continue;
    }

    const ratioValue = normalizeCompareText(ratio[key]);
    const targetValue = normalizeCompareText(target[key]);

    if (ratioValue && ratioValue !== targetValue) {
      return false;
    }
  }

  return true;
}

function getComprehensiveRatioSpecificityTuple(
  ratio: ComprehensiveRatioCandidate,
  target: ComprehensiveRatioTargetScope,
): number[] {
  const effectiveScope = getComprehensiveRatioEffectiveScope(ratio);

  return COMPREHENSIVE_RATIO_SPECIFICITY_PRIORITY_KEYS.map((key) => {
    if (!effectiveScope[key]) {
      return 0;
    }

    const ratioValue = normalizeCompareText(ratio[key]);
    const targetValue = normalizeCompareText(target[key]);

    return ratioValue && targetValue && ratioValue === targetValue ? 1 : 0;
  });
}

function compareComprehensiveRatiosBySpecificity(
  a: ComprehensiveRatioCandidate,
  b: ComprehensiveRatioCandidate,
  target: ComprehensiveRatioTargetScope,
): number {
  const tupleA = getComprehensiveRatioSpecificityTuple(a, target);
  const tupleB = getComprehensiveRatioSpecificityTuple(b, target);

  for (let i = 0; i < tupleA.length; i += 1) {
    if (tupleA[i] !== tupleB[i]) {
      return tupleB[i] - tupleA[i];
    }
  }

  const scopeA = getComprehensiveRatioEffectiveScope(a);
  const scopeB = getComprehensiveRatioEffectiveScope(b);

  const specifiedCountA = COMPREHENSIVE_RATIO_OPTIONAL_SCOPE_KEYS.filter(
    (key) => scopeA[key],
  ).length;

  const specifiedCountB = COMPREHENSIVE_RATIO_OPTIONAL_SCOPE_KEYS.filter(
    (key) => scopeB[key],
  ).length;

  if (specifiedCountA !== specifiedCountB) {
    return specifiedCountB - specifiedCountA;
  }

  const admissionYearDiff = b.admissionYear - a.admissionYear;
  if (admissionYearDiff !== 0) return admissionYearDiff;

  return b.updatedAt.getTime() - a.updatedAt.getTime();
}

const COMPREHENSIVE_RATIO_DEBUG_LIMIT = 20;
const COMPREHENSIVE_RATIO_OPTIONAL_SCOPE_KEYS: Array<
  keyof Pick<
    ComprehensiveRatioTargetScope,
    "admissionName" | "track" | "collegeName" | "recruitmentUnit"
  >
> = ["admissionName", "track", "collegeName", "recruitmentUnit"];

function getComprehensiveRatioEffectiveScope(
  ratio: ComprehensiveRatioCandidate,
): {
  admissionName: boolean;
  track: boolean;
  collegeName: boolean;
  recruitmentUnit: boolean;
} {
  const effective = {
    admissionName: false,
    track: false,
    collegeName: false,
    recruitmentUnit: false,
  };

  let scopeClosed = false;

  for (const key of COMPREHENSIVE_RATIO_OPTIONAL_SCOPE_KEYS) {
    if (scopeClosed) {
      effective[key] = false;
      continue;
    }

    const value = normalizeCompareText(ratio[key]);
    if (!value) {
      scopeClosed = true;
      effective[key] = false;
      continue;
    }

    effective[key] = true;
  }

  return effective;
}

function getNormalizedComprehensiveRatioTargetForDebug(target: ComprehensiveRatioTargetScope) {
  return {
    region: normalizeCompareText(target.region),
    regionAliasCanonical: getRegionAliasGroup(target.region)?.canonicalLabel ?? null,
    universityName: normalizeCompareText(target.universityName),
    admissionType: normalizeCompareText(target.admissionType),
    admissionName: normalizeCompareText(target.admissionName),
    track: normalizeCompareText(target.track),
    collegeName: normalizeCompareText(target.collegeName),
    recruitmentUnit: normalizeCompareText(target.recruitmentUnit),
  };
}

function getNormalizedComprehensiveRatioCandidateForDebug(ratio: ComprehensiveRatioCandidate) {
  return {
    region: normalizeCompareText(ratio.region),
    regionAliasCanonical: getRegionAliasGroup(ratio.region)?.canonicalLabel ?? null,
    universityName: normalizeCompareText(ratio.universityName),
    admissionType: normalizeCompareText(ratio.admissionType),
    admissionName: normalizeCompareText(ratio.admissionName),
    track: normalizeCompareText(ratio.track),
    collegeName: normalizeCompareText(ratio.collegeName),
    recruitmentUnit: normalizeCompareText(ratio.recruitmentUnit),
  };
}

function explainComprehensiveAdmissionContextMismatch(
  ratio: ComprehensiveRatioCandidate,
  target: ComprehensiveRatioTargetScope,
): string | null {
  const ratioAdmissionType = normalizeCompareText(ratio.admissionType);
  const targetAdmissionType = normalizeCompareText(target.admissionType);
  const ratioAdmissionName = normalizeCompareText(ratio.admissionName);
  const targetAdmissionName = normalizeCompareText(target.admissionName);

  if (!ratioAdmissionType) {
    return null;
  }

  if (ratioAdmissionType == targetAdmissionType) {
    return null;
  }

  const ratioIsComprehensive = isComprehensiveAdmission(
    ratio.admissionType,
    ratio.admissionName,
  );
  const targetIsComprehensive = isComprehensiveAdmission(
    target.admissionType,
    target.admissionName,
  );

  if (!ratioIsComprehensive || !targetIsComprehensive) {
    return `admissionType mismatch: ratio=${ratio.admissionType ?? ""} / target=${target.admissionType ?? ""}`;
  }

  if (!ratioAdmissionName) {
    return null;
  }

  if (ratioAdmissionName !== targetAdmissionName) {
    return `admissionName mismatch in comprehensive context: ratio=${ratio.admissionName ?? ""} / target=${target.admissionName ?? ""}`;
  }

  return null;
}

function getComprehensiveRatioMismatchReasons(
  ratio: ComprehensiveRatioCandidate,
  target: ComprehensiveRatioTargetScope,
): string[] {
  const reasons: string[] = [];
  const effectiveScope = getComprehensiveRatioEffectiveScope(ratio);

  const regionMismatchReason = describeRegionAliasMismatch(ratio.region, target.region);
  if (regionMismatchReason) {
    reasons.push(regionMismatchReason);
  }

  if (
    normalizeCompareText(ratio.universityName) !==
    normalizeCompareText(target.universityName)
  ) {
    reasons.push(
      `universityName mismatch: ratio=${ratio.universityName ?? ""} / target=${target.universityName ?? ""}`,
    );
  }

  const admissionContextReason = explainComprehensiveAdmissionContextMismatch(ratio, target);
  if (admissionContextReason) {
    reasons.push(admissionContextReason);
  }

  for (const key of COMPREHENSIVE_RATIO_OPTIONAL_SCOPE_KEYS) {
    if (!effectiveScope[key]) {
      if (normalizeCompareText(ratio[key])) {
        reasons.push(
          `${key} ignored_by_scope_cutoff: ratio=${toStringValue(ratio[key])}`,
        );
      }
      continue;
    }

    const ratioValue = normalizeCompareText(ratio[key]);
    const targetValue = normalizeCompareText(target[key]);

    if (ratioValue && ratioValue !== targetValue) {
      reasons.push(`${key} mismatch: ratio=${toStringValue(ratio[key])} / target=${toStringValue(target[key])}`);
    }
  }

  return reasons;
}

function summarizeComprehensiveRatioCandidateForDebug(
  ratio: ComprehensiveRatioCandidate,
  target: ComprehensiveRatioTargetScope,
) {
  return {
    id: ratio.id,
    admissionYear: ratio.admissionYear,
    updatedAt: ratio.updatedAt.toISOString(),
    raw: {
      region: ratio.region,
      universityName: ratio.universityName,
      admissionType: ratio.admissionType,
      admissionName: ratio.admissionName,
      track: ratio.track,
      collegeName: ratio.collegeName,
      recruitmentUnit: ratio.recruitmentUnit,
      academicCompetencyRatio: ratio.academicCompetencyRatio,
      careerCompetencyRatio: ratio.careerCompetencyRatio,
      communityCompetencyRatio: ratio.communityCompetencyRatio,
    },
    normalized: getNormalizedComprehensiveRatioCandidateForDebug(ratio),
    effectiveScope: getComprehensiveRatioEffectiveScope(ratio),
    specificityTuple: getComprehensiveRatioSpecificityTuple(ratio, target),
    matched: matchesComprehensiveRatioToTarget(ratio, target),
    mismatchReasons: getComprehensiveRatioMismatchReasons(ratio, target),
  };
}

function pickMatchedComprehensiveRatio(
  candidates: ComprehensiveRatioCandidate[],
  target: ComprehensiveRatioTargetScope,
): ComprehensiveRatioCandidate | null {
  const matched = candidates
    .filter((ratio) => matchesComprehensiveRatioToTarget(ratio, target))
    .sort((a, b) => compareComprehensiveRatiosBySpecificity(a, b, target));

  return matched[0] ?? null;
}

function normalizeHakjongDomainKey(
  domainSnapshot: string,
): ComprehensiveCompetencyChartItem["key"] | null {
  const normalized = normalizeCompareText(domainSnapshot);

  if (!normalized) return null;
  if (normalized.includes("학업")) return "academic";
  if (normalized.includes("진로")) return "career";
  if (normalized.includes("공동체")) return "community";
  if (normalized.includes("인성")) return "community";

  return null;
}

function buildHakjongDomainStats(submission: HakjongSubmissionForChart | null) {
  const empty = {
    academic: { questionCount: 0, score: 0 },
    career: { questionCount: 0, score: 0 },
    community: { questionCount: 0, score: 0 },
    totalScore: 0,
  };

  if (!submission) return empty;

  const stats = {
    academic: { questionCount: 0, score: 0 },
    career: { questionCount: 0, score: 0 },
    community: { questionCount: 0, score: 0 },
    totalScore: 0,
  };

  for (const answer of submission.answers) {
    const key = normalizeHakjongDomainKey(answer.domainSnapshot);
    if (!key) continue;

    const earnedScore = Number.isFinite(answer.earnedScore) ? answer.earnedScore : 0;

    stats[key].questionCount += 1;
    stats[key].score += earnedScore;
    stats.totalScore += earnedScore;
  }

  return stats;
}

const DOMAIN_RAW_MAX_SCORE = 150;
const DOMAIN_CONVERTED_MAX_SCORE = 100;

function convertHakjongRawDomainScoreToHundredScale(rawScore: number): number {
  if (!Number.isFinite(rawScore) || rawScore <= 0) return 0;
  return Number(((rawScore / DOMAIN_RAW_MAX_SCORE) * DOMAIN_CONVERTED_MAX_SCORE).toFixed(2));
}

function buildComprehensiveCompetencyScoreResult(params: {
  ratio: ComprehensiveRatioCandidate | null;
  submission: HakjongSubmissionForChart | null;
  admissionType: string | null | undefined;
  admissionName: string | null | undefined;
}): {
  normalizedRatios: ReturnType<typeof buildNormalizedComprehensiveRatioSet>;
  hasRatio: boolean;
  hasSubmissionScore: boolean;
  items: ComprehensiveCompetencyChartItem[];
  totalScore: number | null;
} | null {
  const { ratio, submission, admissionType, admissionName } = params;

  if (!isComprehensiveAdmission(admissionType, admissionName)) {
    return null;
  }

  const stats = buildHakjongDomainStats(submission);
  const answeredQuestionCount =
    stats.academic.questionCount +
    stats.career.questionCount +
    stats.community.questionCount;

  const hasSubmissionScore = answeredQuestionCount > 0;
  const hasRatio = Boolean(ratio);

  if (!hasRatio && !hasSubmissionScore) {
    return null;
  }

  const normalizedRatios = buildNormalizedComprehensiveRatioSet(ratio);

  function createItem(
    key: "academic" | "career" | "community",
    label: string,
    description: string | null,
    universityRatioPercent: number,
  ): ComprehensiveCompetencyChartItem {
    const domain = stats[key];
    const userRawScore =
      hasSubmissionScore && domain.questionCount > 0
        ? Number(domain.score.toFixed(2))
        : null;
    const userConvertedScore =
      userRawScore != null ? convertHakjongRawDomainScoreToHundredScale(userRawScore) : null;
    const weightedPercent =
      userConvertedScore != null && hasRatio
        ? Number(((userConvertedScore * universityRatioPercent) / 100).toFixed(2))
        : null;

    return {
      key,
      label,
      description: toStringValue(description),
      universityRatioPercent: toPercentValue(universityRatioPercent),
      questionCount: domain.questionCount,
      userRawScore,
      userConvertedScore,
      userScore: userConvertedScore,
      userMaxScore: userConvertedScore != null ? DOMAIN_CONVERTED_MAX_SCORE : null,
      userPercent: userConvertedScore,
      weightedPercent,
    };
  }

  const items = rebalanceWeightedPercentItems([
    createItem(
      "academic",
      "학업역량",
      ratio?.academicCompetencyDescription ?? null,
      normalizedRatios.academic,
    ),
    createItem(
      "career",
      "진로역량",
      ratio?.careerCompetencyDescription ?? null,
      normalizedRatios.career,
    ),
    createItem(
      "community",
      "공동체역량",
      ratio?.communityCompetencyDescription ?? null,
      normalizedRatios.community,
    ),
  ]);

  const totalScore =
    hasRatio && hasSubmissionScore
      ? Number(
          items
            .reduce((sum, item) => {
              const value = item.weightedPercent;
              return sum + (value != null && Number.isFinite(value) ? value : 0);
            }, 0)
            .toFixed(2),
        )
      : null;

  return {
    normalizedRatios,
    hasRatio,
    hasSubmissionScore,
    items,
    totalScore,
  };
}

function getComprehensiveCompetencyTotalScore(params: {
  ratio: ComprehensiveRatioCandidate | null;
  submission: HakjongSubmissionForChart | null;
  admissionType: string | null | undefined;
  admissionName: string | null | undefined;
}): number | null {
  return buildComprehensiveCompetencyScoreResult(params)?.totalScore ?? null;
}

function getComprehensiveSupportLevelFromTotalScore(
  totalScore: number | null | undefined,
): SupportLevel | null {
  if (typeof totalScore !== "number" || !Number.isFinite(totalScore)) {
    return null;
  }

  if (totalScore >= 95) return SupportLevel.DOWNWARD;
  if (totalScore >= 90) return SupportLevel.STABLE;
  if (totalScore >= 80) return SupportLevel.FIT;
  if (totalScore >= 60) return SupportLevel.CHALLENGE;
  return SupportLevel.UPWARD;
}

function buildComprehensiveCompetencyChart(params: {
  ratio: ComprehensiveRatioCandidate | null;
  submission: HakjongSubmissionForChart | null;
  premiumLocked: boolean;
  admissionType: string | null;
  admissionName: string | null;
}): ComprehensiveCompetencyChartBlock | null {
  const { ratio, submission, premiumLocked, admissionType, admissionName } = params;
  const computed = buildComprehensiveCompetencyScoreResult({
    ratio,
    submission,
    admissionType,
    admissionName,
  });

  if (!computed) {
    return null;
  }

  const { normalizedRatios, hasRatio, hasSubmissionScore, items, totalScore } = computed;

  const subtitle = premiumLocked
    ? "결제 후 학종 적합성 결과와 대학별 반영 비율을 함께 확인할 수 있습니다."
    : hasRatio && hasSubmissionScore
      ? normalizedRatios.wasNormalized
        ? `학종 적합성 최신 완료 제출(${submission?.version ?? "-"})의 영역별 점수를 150점 만점에서 100점 만점으로 환산한 뒤 모집단위별 대학 반영 비율을 적용했습니다. 비율 합계가 ${normalizedRatios.rawTotal.toFixed(2)}여서 100 기준으로 정규화했습니다.`
        : `학종 적합성 최신 완료 제출(${submission?.version ?? "-"})의 영역별 점수를 150점 만점에서 100점 만점으로 환산한 뒤 모집단위별 대학 반영 비율을 적용했습니다.`
      : hasRatio && !hasSubmissionScore
        ? normalizedRatios.wasNormalized
          ? `학종 적합성 완료 제출이 없어 모집단위별 대학 역량 반영 비율만 표시합니다. 비율 합계가 ${normalizedRatios.rawTotal.toFixed(2)}여서 100 기준으로 정규화했습니다.`
          : "학종 적합성 완료 제출이 없어 모집단위별 대학 역량 반영 비율만 표시합니다."
        : hasSubmissionScore
          ? `대학별 역량 반영 비율 데이터가 없어 학종 적합성 최신 완료 제출(${submission?.version ?? "-"})의 100점 환산 영역 점수만 표시합니다.`
          : "학종 역량 데이터를 표시합니다.";

  return {
    title: "학종 역량 그래프",
    subtitle,
    locked: premiumLocked,
    items,
    totalScore,
    totalMaxScore: totalScore != null ? DOMAIN_CONVERTED_MAX_SCORE : null,
    labels: items.map((item) => item.label),
    series: [
      {
        name: "대학별 반영 비율",
        data: items.map((item) => toPercentValue(item.universityRatioPercent)),
      },
      {
        name: "학종 적합성 검사(100점 환산)",
        data: items.map((item) =>
          item.userConvertedScore != null ? Number(item.userConvertedScore.toFixed(2)) : null,
        ),
      },
      {
        name: "반영 결과",
        data: items.map((item) =>
          item.weightedPercent != null ? Number(item.weightedPercent.toFixed(2)) : null,
        ),
      },
    ],
  };
}

function buildComprehensiveScoreTrendChart(
  chart: ComprehensiveCompetencyChartBlock,
): {
  title: string;
  labels: string[];
  series: ChartSeries[];
} {
  return {
    title: "학종 적합성 반영 그래프",
    labels: chart.labels,
    series: chart.series,
  };
}


function inferSubjectGroupFromGrade(grade: StudentGradeRow) {
  const rawGroup = String(grade.subjectGroupSnapshot ?? "").replace(/\s+/g, "").trim();
  if (rawGroup) {
    return { subjectGroup: rawGroup, inferred: false as const, reason: "snapshot" };
  }

  const subjectName = String(grade.subjectName ?? "").replace(/\s+/g, "").trim();

  if (!subjectName) {
    return { subjectGroup: "기타과목", inferred: true as const, reason: "empty_subject_name_fallback" };
  }

  if (subjectName.includes("한국사")) {
    return { subjectGroup: "한국사", inferred: true as const, reason: "subject_name_korean_history" };
  }

  if (subjectName.includes("국어") || ["문학", "독서", "화법과작문", "언어와매체", "실용국어", "심화국어", "고전읽기"].some((keyword) => subjectName.includes(keyword))) {
    return { subjectGroup: "국어", inferred: true as const, reason: "subject_name_korean" };
  }

  if (subjectName.includes("영어") || ["영미문학", "영어회화", "영어독해", "영어권문화"].some((keyword) => subjectName.includes(keyword))) {
    return { subjectGroup: "영어", inferred: true as const, reason: "subject_name_english" };
  }

  if (["일본어", "중국어", "독일어", "프랑스어", "스페인어", "러시아어", "아랍어", "베트남어"].some((keyword) => subjectName.includes(keyword))) {
    return { subjectGroup: "제2외국어", inferred: true as const, reason: "subject_name_second_foreign_language" };
  }

  if (subjectName.includes("수학") || ["미적분", "확률과통계", "기하", "대수", "수학과제탐구", "기본수학", "인공지능수학", "경제수학", "실용수학"].some((keyword) => subjectName.includes(keyword))) {
    return { subjectGroup: "수학", inferred: true as const, reason: "subject_name_math" };
  }

  if (["통합사회", "사회문화", "생활과윤리", "윤리와사상", "정치와법", "경제", "세계사", "동아시아사", "한국지리", "세계지리", "역사", "도덕", "지리", "사회문제탐구"].some((keyword) => subjectName.includes(keyword))) {
    return { subjectGroup: "사회", inferred: true as const, reason: "subject_name_social" };
  }

  if (["통합과학", "과학탐구실험", "물리", "화학", "생명과학", "지구과학", "과학사", "융합과학", "정보"].some((keyword) => subjectName.includes(keyword))) {
    return { subjectGroup: "과학", inferred: true as const, reason: "subject_name_science" };
  }

  if (subjectName.includes("한문")) {
    return { subjectGroup: "한문", inferred: true as const, reason: "subject_name_chinese_classics" };
  }

  return { subjectGroup: "기타과목", inferred: true as const, reason: "subject_name_default_other" };
}

function mapStudentGradeToCalculationRow(grade: StudentGradeRow) {
  const schoolYear = grade.schoolYear ?? 0;
  const semester = grade.semester ?? 0;
  const credits = grade.credits ?? 0;
  const rawScore = grade.rawScore ?? 0;
  const averageScore = grade.averageScore ?? 0;
  const standardDeviation = grade.standardDeviation ?? 0;
  const achievement = grade.achievement ?? "";
  const rankGrade = grade.grade ?? 0;
  const enrolledStudentCount = grade.enrolledStudentCount ?? 0;
  const achievementARatio = grade.achievementARatio ?? 0;
  const achievementBRatio = grade.achievementBRatio ?? 0;
  const achievementCRatio = grade.achievementCRatio ?? 0;
  const resolvedSubjectGroup = inferSubjectGroupFromGrade(grade);

  return {
    academicTerm:
      grade.academicTermLabel || `${schoolYear}학년 ${semester}학기`,
    schoolYear,
    semester,
    subjectName: grade.subjectName ?? "",
    subjectGroup: resolvedSubjectGroup.subjectGroup,
    completionType: grade.completionTypeSnapshot ?? "",
    unit: String(credits),
    credits,
    rawScore,
    score: rawScore,
    averageScore,
    standardDeviation,
    achievement,
    grade: rankGrade,
    rankGrade,
    enrolledStudentCount,
    achievementARatio,
    achievementBRatio,
    achievementCRatio,
    __subjectGroupInferenceReason: resolvedSubjectGroup.reason,
    __subjectGroupWasInferred: resolvedSubjectGroup.inferred,
  };
}

function mapAttendanceToCalculationInput(attendance: StudentAttendanceRow | null) {
  if (!attendance) return null;

  return {
    includeAttendance: attendance.includeAttendance,
    absence: attendance.absence != null ? String(attendance.absence) : "",
    absenceDays: attendance.absence != null ? String(attendance.absence) : "",
    lateness: attendance.lateness != null ? String(attendance.lateness) : "",
    earlyLeave: attendance.earlyLeave != null ? String(attendance.earlyLeave) : "",
    outing: attendance.outing != null ? String(attendance.outing) : "",
  };
}

function getLatestTimestamp(
  values: Array<Date | string | number | null | undefined>,
): number {
  return values.reduce<number>((max, value) => {
    if (value == null) return max;

    if (value instanceof Date) {
      const time = value.getTime();
      return Number.isFinite(time) ? Math.max(max, time) : max;
    }

    if (typeof value === "number") {
      return Number.isFinite(value) ? Math.max(max, value) : max;
    }

    if (typeof value === "string") {
      const time = new Date(value).getTime();
      return Number.isFinite(time) ? Math.max(max, time) : max;
    }

    return max;
  }, 0);
}

function isRulePayloadObject(
  value: Prisma.JsonValue | null,
): value is Prisma.JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasEmbeddedScoreTablePayload(payload: Prisma.JsonObject): boolean {
  const binding = payload["scoreTableBinding"];
  const rows = payload["scoreTableRows"];

  return (
    !!binding &&
    typeof binding === "object" &&
    !Array.isArray(binding) &&
    (binding as Record<string, unknown>)["applyMode"] !== "NONE" &&
    Array.isArray(rows) &&
    rows.length > 0
  );
}

async function hydrateRulePayloadWithStoredScoreTable(
  ruleId: string,
  rawPayload: Prisma.JsonObject,
): Promise<HydratedCalculateUniversityConversionPayload> {
  if (hasEmbeddedScoreTablePayload(rawPayload)) {
    return rawPayload as unknown as HydratedCalculateUniversityConversionPayload;
  }

  const delegate = (db as unknown as Record<string, unknown>)[
    "universityConversionRuleScoreTableBinding"
  ] as
    | {
        findUnique?: (args: {
          where: { ruleId: string };
          include: {
            scoreTable: {
              include: {
                rows: {
                  orderBy: { sortOrder: "asc" };
                };
              };
            };
          };
        }) => Promise<
          | {
              applyMode: string;
              sourceMetric: string;
              baseColumn: string;
              scoreTable: {
                rows: ScoreTableRowRecord[];
              } | null;
            }
          | null
        >;
      }
    | undefined;

  if (!delegate?.findUnique) {
    return rawPayload as unknown as HydratedCalculateUniversityConversionPayload;
  }

  const binding = await delegate.findUnique({
    where: { ruleId },
    include: {
      scoreTable: {
        include: {
          rows: {
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
  });

  if (!binding?.scoreTable?.rows?.length) {
    return rawPayload as unknown as HydratedCalculateUniversityConversionPayload;
  }

  const scoreTableBinding: ScoreTableBindingPayload = {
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
  };

  const scoreTableRows: ScoreTableRowPayload[] = binding.scoreTable.rows.map((row: ScoreTableRowRecord) => ({
    minScore: toNumber(row["minScore"]) ?? 0,
    maxScore: toNumber(row["maxScore"]) ?? 0,
    finalGrade: toNumber(row["finalGrade"]) ?? 0,
    score1000: toNumber(row["score1000"]) ?? 0,
    score700: toNumber(row["score700"]) ?? 0,
    score400: toNumber(row["score400"]) ?? 0,
    score200: toNumber(row["score200"]) ?? 0,
    score150: toNumber(row["score150"]) ?? 0,
    sortOrder: toNumber(row["sortOrder"]) ?? 0,
  }));

  return {
    ...(rawPayload as unknown as CalculateUniversityConversionPayload),
    scoreTableBinding,
    scoreTableRows
  };
}


async function getRuleScoreTableUpdatedAtMap(
  ruleIds: string[],
): Promise<Map<string, number>> {
  const normalizedRuleIds = Array.from(
    new Set(ruleIds.filter((ruleId): ruleId is string => hasText(ruleId))),
  );
  const result = new Map<string, number>();

  if (normalizedRuleIds.length === 0) {
    return result;
  }

  const delegate = (db as unknown as Record<string, unknown>)[
    "universityConversionRuleScoreTableBinding"
  ] as
    | {
        findMany?: (args: {
          where: { ruleId: { in: string[] } };
          include: {
            scoreTable: {
              include: {
                rows: true;
              };
            };
          };
        }) => Promise<unknown[]>;
      }
    | undefined;

  if (!delegate?.findMany) {
    return result;
  }

  try {
    const bindings = await delegate.findMany({
      where: {
        ruleId: {
          in: normalizedRuleIds,
        },
      },
      include: {
        scoreTable: {
          include: {
            rows: true,
          },
        },
      },
    });

    for (const binding of bindings) {
      const bindingRecord = binding as Record<string, unknown>;
      const ruleId = toStringValue(bindingRecord["ruleId"]);

      if (!ruleId) {
        continue;
      }

      const scoreTable =
        bindingRecord["scoreTable"] &&
        typeof bindingRecord["scoreTable"] === "object" &&
        !Array.isArray(bindingRecord["scoreTable"])
          ? (bindingRecord["scoreTable"] as Record<string, unknown>)
          : null;
      const scoreTableRows = Array.isArray(scoreTable?.["rows"])
        ? (scoreTable?.["rows"] as unknown[])
        : [];

      result.set(
        ruleId,
        getLatestTimestamp([
          bindingRecord["updatedAt"] as Date | string | number | null | undefined,
          scoreTable?.["updatedAt"] as Date | string | number | null | undefined,
          ...scoreTableRows.map((row) =>
            row && typeof row === "object" && !Array.isArray(row)
              ? ((row as Record<string, unknown>)["updatedAt"] as
                  | Date
                  | string
                  | number
                  | null
                  | undefined)
              : undefined,
          ),
        ]),
      );
    }
  } catch (error) {
    console.error(
      "[student/admissions/search/[id]] score table updatedAt lookup error:",
      error,
    );
  }

  return result;
}

function getUniversityComprehensiveRatioDelegate(): UniversityComprehensiveRatioDelegate | null {
  const candidate = (db as unknown as Record<string, unknown>)["universityComprehensiveRatio"];
  if (!candidate || typeof candidate !== "object") return null;
  const delegate = candidate as Partial<UniversityComprehensiveRatioDelegate>;
  if (typeof delegate.findMany !== "function") return null;
  return delegate as UniversityComprehensiveRatioDelegate;
}

function stringifyError(error: unknown): string {
  if (error instanceof Error) {
    const own = Object.getOwnPropertyNames(error).reduce<Record<string, unknown>>(
      (acc, key) => {
        acc[key] = (error as unknown as Record<string, unknown>)[key];
        return acc;
      },
      {},
    );
    return `${error.name}: ${error.message} ${JSON.stringify(own)}`;
  }

  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function isUniversityComprehensiveRatioTableMissingError(error: unknown): boolean {
  const text = stringifyError(error);
  return (
    text.includes("UniversityComprehensiveRatio") &&
    (text.includes("TableDoesNotExist") ||
      text.includes("P2021") ||
      text.includes("no such table") ||
      (text.includes("relation") && text.includes("does not exist")))
  );
}

async function getOptionalCurrentUser() {
  try {
    return await getCurrentUser();
  } catch (error) {
    console.error("[student/admissions/search/[id]] getCurrentUser failed:", error);
    return null;
  }
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "id가 없습니다." },
        { status: 400 },
      );
    }

    const row = await db.admissionResult.findFirst({
      where: { id, isActive: true },
      select: {
        id: true,
        updatedAt: true,
        region: true,
        universityName: true,
        admissionType: true,
        admissionName: true,
        track: true,
        collegeName: true,
        recruitmentUnit: true,
        admissionMethod: true,
        studentRecordReflection: true,
        admissionSpecialNotes: true,
        minimumAcademicRequirement: true,
        applicationPeriod: true,
        firstRoundAnnouncement: true,
        interviewOrEssayDate: true,
        finalAnnouncement: true,
        currentHeadcountRaw: true,
        year26RecruitmentCountRaw: true,
        year26ApplicantCountRaw: true,
        year26CompetitionRateRaw: true,
        year26AdditionalPassCountRaw: true,
        year26MinSatisfiedRateRaw: true,
        year26MinSatisfiedCountRaw: true,
        year26ActualCompetitionRateRaw: true,
        year26Score50Raw: true,
        year26Score70Raw: true,
        year26Converted50Raw: true,
        year26Converted70Raw: true,
        year25RecruitmentCountRaw: true,
        year25ApplicantCountRaw: true,
        year25CompetitionRateRaw: true,
        year25AdditionalPassCountRaw: true,
        year25MinSatisfiedRateRaw: true,
        year25MinSatisfiedCountRaw: true,
        year25ActualCompetitionRateRaw: true,
        year25Score50Raw: true,
        year25Score70Raw: true,
        year25Converted50Raw: true,
        year25Converted70Raw: true,
        year24RecruitmentCountRaw: true,
        year24ApplicantCountRaw: true,
        year24CompetitionRateRaw: true,
        year24AdditionalPassCountRaw: true,
        year24MinSatisfiedRateRaw: true,
        year24MinSatisfiedCountRaw: true,
        year24ActualCompetitionRateRaw: true,
        year24Score50Raw: true,
        year24Score70Raw: true,
        year24Converted50Raw: true,
        year24Converted70Raw: true,
      },
    });

    if (!row) {
      return NextResponse.json(
        { success: false, message: "데이터를 찾을 수 없습니다." },
        { status: 404 },
      );
    }

    const region = toStringValue(row.region);
    const universityName = toStringValue(row.universityName);
    const admissionType = toStringValue(row.admissionType);
    const admissionName = toStringValue(row.admissionName);
    const track = toStringValue(row.track);
    const collegeName = toStringValue(row.collegeName);
    const recruitmentUnit = toStringValue(row.recruitmentUnit);

    const universityComprehensiveRatioDelegate =
      getUniversityComprehensiveRatioDelegate();

    let comprehensiveRatioCandidates: ComprehensiveRatioCandidate[] = [];

    if (
      isComprehensiveAdmission(admissionType, admissionName) &&
      universityComprehensiveRatioDelegate
    ) {
      try {
        comprehensiveRatioCandidates =
          await universityComprehensiveRatioDelegate.findMany({
            where: {
              isActive: true,
              universityName,
            },
            select: {
              id: true,
              updatedAt: true,
              admissionYear: true,
              region: true,
              universityName: true,
              admissionType: true,
              admissionName: true,
              track: true,
              collegeName: true,
              recruitmentUnit: true,
              academicCompetencyRatio: true,
              academicCompetencyDescription: true,
              careerCompetencyRatio: true,
              careerCompetencyDescription: true,
              communityCompetencyRatio: true,
              communityCompetencyDescription: true,
            },
          });
      } catch (error) {
        if (isUniversityComprehensiveRatioTableMissingError(error)) {
          console.warn(
            "[student/admissions/search/[id]] UniversityComprehensiveRatio table missing; continuing without ratio data.",
          );
          comprehensiveRatioCandidates = [];
        } else {
          throw error;
        }
      }
    }

    const comprehensiveRatioTarget: ComprehensiveRatioTargetScope = {
      region,
      universityName,
      admissionType,
      admissionName,
      track,
      collegeName,
      recruitmentUnit,
    };

    const matchedComprehensiveRatio: ComprehensiveRatioCandidate | null =
      pickMatchedComprehensiveRatio(
        comprehensiveRatioCandidates,
        comprehensiveRatioTarget,
      );

    let nearbyComprehensiveRatioCandidates: ComprehensiveRatioCandidate[] = [];

    if (
      isComprehensiveAdmission(admissionType, admissionName) &&
      universityComprehensiveRatioDelegate &&
      !matchedComprehensiveRatio &&
      comprehensiveRatioCandidates.length === 0
    ) {
      try {
        nearbyComprehensiveRatioCandidates =
          await universityComprehensiveRatioDelegate.findMany({
            where: {
              isActive: true,
              region,
            },
            select: {
              id: true,
              updatedAt: true,
              admissionYear: true,
              region: true,
              universityName: true,
              admissionType: true,
              admissionName: true,
              track: true,
              collegeName: true,
              recruitmentUnit: true,
              academicCompetencyRatio: true,
              academicCompetencyDescription: true,
              careerCompetencyRatio: true,
              careerCompetencyDescription: true,
              communityCompetencyRatio: true,
              communityCompetencyDescription: true,
            },
          });
      } catch (error) {
        if (isUniversityComprehensiveRatioTableMissingError(error)) {
          nearbyComprehensiveRatioCandidates = [];
        } else {
          throw error;
        }
      }
    }

    if (isComprehensiveAdmission(admissionType, admissionName)) {
      const ratioDebugPayload = {
        admissionResultId: row.id,
        target: comprehensiveRatioTarget,
        normalizedTarget: getNormalizedComprehensiveRatioTargetForDebug(
          comprehensiveRatioTarget,
        ),
        exactUniversityCandidateCount: comprehensiveRatioCandidates.length,
        matchedRatioId: matchedComprehensiveRatio?.id ?? null,
        matchedRatioSummary: matchedComprehensiveRatio
          ? summarizeComprehensiveRatioCandidateForDebug(
              matchedComprehensiveRatio,
              comprehensiveRatioTarget,
            )
          : null,
        candidateSamples: comprehensiveRatioCandidates
          .slice(0, COMPREHENSIVE_RATIO_DEBUG_LIMIT)
          .map((ratio) =>
            summarizeComprehensiveRatioCandidateForDebug(
              ratio,
              comprehensiveRatioTarget,
            ),
          ),
        nearbyRegionCandidateCount:
          !matchedComprehensiveRatio && comprehensiveRatioCandidates.length === 0
            ? nearbyComprehensiveRatioCandidates.length
            : undefined,
        nearbyRegionCandidateSamples:
          !matchedComprehensiveRatio && comprehensiveRatioCandidates.length === 0
            ? nearbyComprehensiveRatioCandidates
                .slice(0, COMPREHENSIVE_RATIO_DEBUG_LIMIT)
                .map((ratio) =>
                  summarizeComprehensiveRatioCandidateForDebug(
                    ratio,
                    comprehensiveRatioTarget,
                  ),
                )
            : undefined,
      };

      console.log(
        "[admissions detail] comprehensive ratio debug\n" +
          JSON.stringify(ratioDebugPayload, null, 2),
      );
    }

    const user = await getOptionalCurrentUser();

    let premiumLocked = true;
    let convertedScoreDisplay = "결제 후 이용 가능";
    let supportLevelDisplay = "결제 후 이용 가능";
    let saved = false;
    let latestHakjongSubmission: HakjongSubmissionForChart | null = null;

    if (user?.id) {
      if (isComprehensiveAdmission(admissionType, admissionName)) {
        latestHakjongSubmission = await db.hakjongFitSubmission.findFirst({
          where: {
            userId: user.id,
            completedAt: {
              not: null,
            },
          },
          orderBy: [
            { completedAt: "desc" },
            { updatedAt: "desc" },
            { createdAt: "desc" },
          ],
          select: {
            id: true,
            version: true,
            totalQuestionCount: true,
            completedAt: true,
            updatedAt: true,
            answers: {
              orderBy: [{ displayOrder: "asc" }],
              select: {
                questionId: true,
                displayOrder: true,
                earnedScore: true,
                domainSnapshot: true,
              },
            },
          },
        });
      }

      const now = new Date();

      const entitlement = await db.userEntitlement.findFirst({
        where: {
          userId: user.id,
          featureCode: EntitlementFeatureCode.ANALYSIS_30D,
          status: EntitlementStatus.ACTIVE,
          expiresAt: {
            gt: now,
          },
        },
        select: {
          id: true,
        },
      });

      premiumLocked = !entitlement;

      if (entitlement) {
        const [cachedAnalysis, savedItem, lockedSubmission, attendance, ruleCandidates] =
          await Promise.all([
            db.studentAdmissionAnalysisResult.findUnique({
              where: {
                userId_admissionResultId: {
                  userId: user.id,
                  admissionResultId: row.id,
                },
              },
              select: {
                convertedScore: true,
                supportLevel: true,
                calculatedAt: true,
                calculationMemo: true,
              },
            }),
            db.studentSavedRecruitmentUnit.findUnique({
              where: {
                userId_admissionResultId: {
                  userId: user.id,
                  admissionResultId: row.id,
                },
              },
              select: {
                id: true,
              },
            }),
            db.studentRecordSubmission.findFirst({
              where: {
                userId: user.id,
                isLocked: true,
              },
              orderBy: [
                { finalizedAt: "desc" },
                { updatedAt: "desc" },
                { createdAt: "desc" },
              ],
              select: {
                id: true,
                updatedAt: true,
                finalizedAt: true,
                inputMethod: true,
                grades: {
                  orderBy: [
                    { schoolYear: "asc" },
                    { semester: "asc" },
                    { subjectName: "asc" },
                  ],
                  select: {
                    schoolYear: true,
                    semester: true,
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
                    enrolledStudentCount: true,
                    achievementARatio: true,
                    achievementBRatio: true,
                    achievementCRatio: true,
                  },
                },
              },
            }),
            db.studentRecordAttendance.findUnique({
              where: {
                userId: user.id,
              },
              select: {
                includeAttendance: true,
                absence: true,
                lateness: true,
                earlyLeave: true,
                outing: true,
                updatedAt: true,
              },
            }),
            db.universityConversionRule.findMany({
              where: {
                status: UniversityConversionRuleStatus.ACTIVE,
                isActive: true,
                region,
                university: universityName,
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

        const ruleScoreTableUpdatedAtMap = await getRuleScoreTableUpdatedAtMap(
          ruleCandidates.map((rule) => rule.id),
        );

        saved = Boolean(savedItem);

        const targetScope: RuleTargetScope = {
          region,
          university: universityName,
          admissionType,
          admissionName,
          track,
          collegeName,
          recruitmentUnit,
        };

        const matchedRule =
          ruleCandidates
            .filter((rule: RuleCandidate) => matchesRuleToTarget(rule, targetScope))
            .sort((a: RuleCandidate, b: RuleCandidate) =>
              compareRulesBySpecificity(a, b),
            )[0] ?? null;

        const latestSourceUpdatedAt: number = getLatestTimestamp([
          row.updatedAt,
          lockedSubmission?.updatedAt,
          lockedSubmission?.finalizedAt,
          attendance?.updatedAt,
          matchedRule?.updatedAt,
          matchedRule ? ruleScoreTableUpdatedAtMap.get(matchedRule.id) : undefined,
          matchedComprehensiveRatio?.updatedAt,
          latestHakjongSubmission?.updatedAt,
          latestHakjongSubmission?.completedAt,
        ]);

        const hasUsableCachedScore =
          cachedAnalysis?.convertedScore != null &&
          Number.isFinite(cachedAnalysis.convertedScore) &&
          cachedAnalysis.convertedScore > 0;

        const cacheFresh = Boolean(
          cachedAnalysis?.calculatedAt &&
            cachedAnalysis.calculatedAt.getTime() >= latestSourceUpdatedAt &&
            hasUsableCachedScore &&
            cachedAnalysis?.calculationMemo?.includes(
              UNIVERSITY_CONVERSION_ANALYSIS_CACHE_VERSION,
            ),
        );

        let effectiveAnalysis = cachedAnalysis;

        const isComprehensive = isComprehensiveAdmission(admissionType, admissionName);
        const isSchoolRecord = isSchoolRecordAdmission(admissionType, admissionName);
        const isEssay = isEssayAdmission(admissionType, admissionName);
        const runtimeComprehensiveTotalScore = getComprehensiveCompetencyTotalScore({
          ratio: matchedComprehensiveRatio,
          submission: latestHakjongSubmission,
          admissionType,
          admissionName,
        });

        if (!cacheFresh) {
          let nextConvertedScore: number | null = null;
          let nextSupportLevel: SupportLevel | null = null;
          let nextMemo = "";

          if (isEssay) {
            nextMemo = "NOT_SUPPORTED_FOR_ESSAY_ADMISSION";
          } else if (isComprehensive) {
            if (!latestHakjongSubmission) {
              nextMemo = "NO_COMPLETED_HAKJONG_SUBMISSION";
            } else if (!matchedComprehensiveRatio) {
              nextMemo = "NO_MATCHED_COMPREHENSIVE_RATIO";
            } else if (runtimeComprehensiveTotalScore == null) {
              nextMemo = `COMPREHENSIVE_RATIO:${matchedComprehensiveRatio.id}:EMPTY_OR_ZERO_SCORE`;
            } else {
              nextConvertedScore = runtimeComprehensiveTotalScore;
              nextSupportLevel = getComprehensiveSupportLevelFromTotalScore(
                runtimeComprehensiveTotalScore,
              );
              nextMemo = `COMPREHENSIVE_RATIO:${matchedComprehensiveRatio.id}`;
            }
          } else if (!isSchoolRecord) {
            nextMemo = "NOT_SUPPORTED_FOR_THIS_ADMISSION_TYPE";
          } else if (!lockedSubmission || lockedSubmission.grades.length === 0) {
            nextMemo = "NO_LOCKED_STUDENT_RECORD";

            console.log("[admissions detail] no locked submission", {
              admissionResultId: row.id,
              userId: user.id,
            });
          } else if (!matchedRule) {
            nextMemo = "NO_ACTIVE_UNIVERSITY_CONVERSION_RULE";

            console.log("[admissions detail] no matched rule", {
              admissionResultId: row.id,
              userId: user.id,
              targetScope,
              ruleCandidateCount: ruleCandidates.length,
              ruleCandidates: ruleCandidates.map((rule) => ({
                id: rule.id,
                region: rule.region,
                university: rule.university,
                admissionType: rule.admissionType,
                admissionName: rule.admissionName,
                track: rule.track,
                collegeName: rule.collegeName,
                recruitmentUnit: rule.recruitmentUnit,
              })),
            });
          } else if (!isRulePayloadObject(matchedRule.rawPayload)) {
            nextMemo = "INVALID_RULE_PAYLOAD";

            console.log("[admissions detail] invalid rule payload", {
              admissionResultId: row.id,
              userId: user.id,
              ruleId: matchedRule.id,
              payloadType: typeof matchedRule.rawPayload,
              isArray: Array.isArray(matchedRule.rawPayload),
              payloadPreview: matchedRule.rawPayload,
            });
          } else {
            const attendanceInput = mapAttendanceToCalculationInput(attendance);
            const scoreRows = lockedSubmission.grades.map(
              mapStudentGradeToCalculationRow,
            );
            const hydratedPayload = await hydrateRulePayloadWithStoredScoreTable(
              matchedRule.id,
              matchedRule.rawPayload,
            );

            console.log("[admissions detail] calculation input", {
              admissionResultId: row.id,
              userId: user.id,
              ruleId: matchedRule.id,
              scoreRowCount: scoreRows.length,
              attendanceInput,
              firstScoreRow: scoreRows[0] ?? null,
            });

            const summary = calculateUniversityConversionSummaryFromTestSet({
              payload: hydratedPayload,
              scoreRows,
              attendance: attendanceInput,
            });

            const summaryRecord = summary as Record<string, unknown>;

            nextConvertedScore = extractCalculatedScore(summary);
            nextMemo = `RULE:${matchedRule.id}:${UNIVERSITY_CONVERSION_ANALYSIS_CACHE_VERSION}`;

            console.log("[admissions detail] calculated summary", {
              admissionResultId: row.id,
              userId: user.id,
              ruleId: matchedRule.id,
              extractedScore: nextConvertedScore,
              finalScore: summaryRecord.finalScore ?? null,
              convertedScore: summaryRecord.convertedScore ?? null,
              totalScore: summaryRecord.totalScore ?? null,
              summary,
            });
          }

          console.log("[admissions detail] upsert payload", {
            admissionResultId: row.id,
            userId: user.id,
            nextConvertedScore,
            nextSupportLevel,
            nextMemo,
          });

          effectiveAnalysis = await db.studentAdmissionAnalysisResult.upsert({
            where: {
              userId_admissionResultId: {
                userId: user.id,
                admissionResultId: row.id,
              },
            },
            update: {
              convertedScore: nextConvertedScore,
              ...(isComprehensive ? { supportLevel: nextSupportLevel } : {}),
              calculatedAt: new Date(),
              calculationMemo: nextMemo,
            },
            create: {
              userId: user.id,
              admissionResultId: row.id,
              convertedScore: nextConvertedScore,
              supportLevel: isComprehensive ? nextSupportLevel : null,
              calculatedAt: new Date(),
              calculationMemo: nextMemo,
            },
            select: {
              convertedScore: true,
              supportLevel: true,
              calculatedAt: true,
              calculationMemo: true,
            },
          });

          console.log("[admissions detail] effective analysis after upsert", {
            admissionResultId: row.id,
            userId: user.id,
            effectiveAnalysis,
          });
        } else {
          console.log("[admissions detail] cache fresh", {
            admissionResultId: row.id,
            userId: user.id,
            calculatedAt: cachedAnalysis?.calculatedAt ?? null,
            calculationMemo: cachedAnalysis?.calculationMemo ?? null,
            convertedScore: cachedAnalysis?.convertedScore ?? null,
          });
        }

        if (isEssay) {
          convertedScoreDisplay = "없음";
          supportLevelDisplay = "-";
        } else if (isComprehensive) {
          const displayedScore =
            runtimeComprehensiveTotalScore ?? effectiveAnalysis?.convertedScore ?? null;
          const displayedSupportLevel =
            effectiveAnalysis?.supportLevel ??
            getComprehensiveSupportLevelFromTotalScore(displayedScore);
          convertedScoreDisplay = displayedScore != null ? displayedScore.toFixed(2) : "-";
          supportLevelDisplay = displayedSupportLevel
            ? getSupportLevelLabel(displayedSupportLevel)
            : "-";
        } else if (isSchoolRecord) {
          convertedScoreDisplay = toFixedScore(effectiveAnalysis?.convertedScore);
          supportLevelDisplay = effectiveAnalysis?.supportLevel
            ? getSupportLevelLabel(effectiveAnalysis.supportLevel)
            : "-";
        } else {
          convertedScoreDisplay = "-";
          supportLevelDisplay = "-";
        }
      }
    }

    const yearRows = buildYearTableRows(row);
    const baseCharts = buildBaseCharts(yearRows, row.currentHeadcountRaw);
    const comprehensiveCompetencyChart = buildComprehensiveCompetencyChart({
      ratio: matchedComprehensiveRatio,
      submission: latestHakjongSubmission,
      premiumLocked,
      admissionType,
      admissionName,
    });
    const scoreTrendChart =
      isComprehensiveAdmission(admissionType, admissionName) &&
      comprehensiveCompetencyChart
        ? buildComprehensiveScoreTrendChart(comprehensiveCompetencyChart)
        : baseCharts.scoreTrend;

    const item: DetailItem = {
      id: row.id,
      identity: {
        region: toDisplayText(region),
        universityName: toDisplayText(universityName),
        admissionType: toDisplayText(admissionType),
        admissionName: toDisplayText(admissionName),
        track: toDisplayText(track),
        collegeName: toDisplayText(collegeName),
        recruitmentUnit: toDisplayText(recruitmentUnit),
      },
      recruitmentCount2027: {
        label: "2027학년도 모집인원",
        shortLabel: "27인원",
        raw: row.currentHeadcountRaw,
        display: toDisplayText(row.currentHeadcountRaw),
      },
      summaryFields: buildSummaryFields({
        admissionMethod: row.admissionMethod,
        studentRecordReflection: row.studentRecordReflection,
        minimumAcademicRequirement: row.minimumAcademicRequirement,
        applicationPeriod: row.applicationPeriod,
        firstRoundAnnouncement: row.firstRoundAnnouncement,
        interviewOrEssayDate: row.interviewOrEssayDate,
        finalAnnouncement: row.finalAnnouncement,
        admissionSpecialNotes: row.admissionSpecialNotes,
        comprehensiveTotalScoreDisplay:
          isComprehensiveAdmission(admissionType, admissionName) && !premiumLocked
            ? comprehensiveCompetencyChart?.totalScore != null
              ? `${comprehensiveCompetencyChart.totalScore.toFixed(2)} / ${DOMAIN_CONVERTED_MAX_SCORE}`
              : "-"
            : undefined,
      }),
      yearTable: {
        columns: [
          "학년도",
          "모집인원",
          "지원인원",
          "경쟁률",
          "추가합격",
          "최저충족률",
          "최저충족인원",
          "실질경쟁률",
          "50컷",
          "70컷",
          "환산50%",
          "환산70%",
        ],
        rows: yearRows,
      },
      charts: {
        competitionRate: baseCharts.competitionRate,
        scoreTrend: scoreTrendChart,
        comprehensiveCompetency: comprehensiveCompetencyChart,
      },
      premium: {
        locked: premiumLocked,
        title: "유료 서비스",
        items: [
          {
            label: "내성적",
            description: premiumLocked ? "결제 후 이용 가능" : convertedScoreDisplay,
            locked: premiumLocked,
          },
          {
            label: "지원가능성",
            description: premiumLocked ? "결제 후 이용 가능" : supportLevelDisplay,
            locked: premiumLocked,
          },
          {
            label: saved ? "저장됨" : "저장",
            description: premiumLocked
              ? "결제 후 이용 가능"
              : saved
                ? "내 입시 전략에 저장됨"
                : "클릭하여 저장",
            locked: premiumLocked,
          },
        ],
        saveAction: {
          label: saved ? "저장됨" : "저장",
        },
      },
    };

    return NextResponse.json({ success: true, item });
  } catch (error) {
    console.error("[student/admissions/search/[id]] GET error:", error);
    return NextResponse.json(
      { success: false, message: "입결 상세 데이터를 불러오는 중 오류가 발생했습니다." },
      { status: 500 },
    );
  }
}
