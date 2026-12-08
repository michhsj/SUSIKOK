import type { SupportLevel } from "@prisma/client";

export type SupportScoreScale = "GRADE_9" | "SCORE_100" | "SCORE_1000";

export function parseSupportNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    const normalized = value.replace(/,/g, "").replace(/[^0-9.\-]/g, "").trim();
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

export function inferSupportScoreScale(input: {
  myScore: number | string | null | undefined;
  cut70Score: number | string | null | undefined;
}): SupportScoreScale | null {
  const myScore = parseSupportNumber(input.myScore);
  const cut70Score = parseSupportNumber(input.cut70Score);
  const values = [myScore, cut70Score].filter(
    (value): value is number => value != null && Number.isFinite(value),
  );

  if (values.length === 0) return null;

  const maxAbs = Math.max(...values.map((value) => Math.abs(value)));

  if (maxAbs <= 9.9) return "GRADE_9";
  if (maxAbs >= 300) return "SCORE_1000";
  return "SCORE_100";
}

function normalizeNegativeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

export function calculateSupportGap(
  scale: SupportScoreScale,
  myScore: number,
  cut70Score: number,
): number {
  const rawGap = scale === "GRADE_9" ? cut70Score - myScore : myScore - cut70Score;

  if (scale === "GRADE_9") {
    return normalizeNegativeZero(Math.round(rawGap * 100) / 100);
  }

  return normalizeNegativeZero(Math.round(rawGap * 10) / 10);
}

export function getSupportLevelFromScores(input: {
  myScore: number | string | null | undefined;
  cut70Score: number | string | null | undefined;
}): SupportLevel | null {
  const myScore = parseSupportNumber(input.myScore);
  const cut70Score = parseSupportNumber(input.cut70Score);
  const scale = inferSupportScoreScale({ myScore, cut70Score });

  if (myScore == null || cut70Score == null || scale == null) {
    return null;
  }

  const gap = calculateSupportGap(scale, myScore, cut70Score);

  if (scale === "GRADE_9") {
    if (gap >= 0.5) return "DOWNWARD";
    if (gap >= 0.2) return "STABLE";
    if (gap >= -0.1) return "FIT";
    if (gap > -0.5) return "CHALLENGE";
    return "UPWARD";
  }

  if (scale === "SCORE_100") {
    if (gap >= 3.0) return "DOWNWARD";
    if (gap >= 1.0) return "STABLE";
    if (gap >= -0.9) return "FIT";
    if (gap > -3.0) return "CHALLENGE";
    return "UPWARD";
  }

  if (gap >= 5.0) return "DOWNWARD";
  if (gap >= 2.1) return "STABLE";
  if (gap >= -1.0) return "FIT";
  if (gap > -5.0) return "CHALLENGE";
  return "UPWARD";
}
