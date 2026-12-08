export type ScoreTableBaseColumn =
  | "SCORE_1000"
  | "SCORE_700"
  | "SCORE_400"
  | "SCORE_200"
  | "SCORE_150";

export type ScoreTableApplyMode =
  | "NONE"
  | "INTEGRATED_AVERAGE_TO_BASE_SCORE";

export type ScoreTableSourceMetric = "INTEGRATED_AVERAGE_SCORE";

export type ScoreTableRow = {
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

export type ScoreTableBinding = {
  applyMode: ScoreTableApplyMode;
  sourceMetric: ScoreTableSourceMetric;
  baseColumn: ScoreTableBaseColumn;
};

export function getScoreTableColumnValue(
  row: ScoreTableRow,
  baseColumn: ScoreTableBaseColumn
) {
  switch (baseColumn) {
    case "SCORE_1000":
      return row.score1000;
    case "SCORE_700":
      return row.score700;
    case "SCORE_400":
      return row.score400;
    case "SCORE_200":
      return row.score200;
    case "SCORE_150":
      return row.score150;
    default:
      return row.score1000;
  }
}

export function findScoreTableRow(
  averageScore: number,
  rows: ScoreTableRow[]
): ScoreTableRow | null {
  const sortedRows = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    sortedRows.find(
      (row) => averageScore >= row.minScore && averageScore <= row.maxScore
    ) ?? null
  );
}

export function resolveScoreByIntegratedAverageScore(options: {
  integratedAverageScore: number;
  rows: ScoreTableRow[];
  binding: ScoreTableBinding;
}) {
  if (options.binding.applyMode !== "INTEGRATED_AVERAGE_TO_BASE_SCORE") {
    return null;
  }

  const matchedRow = findScoreTableRow(
    options.integratedAverageScore,
    options.rows
  );

  if (!matchedRow) {
    return null;
  }

  return {
    matchedRow,
    finalGrade: matchedRow.finalGrade,
    finalScore: getScoreTableColumnValue(matchedRow, options.binding.baseColumn),
  };
}

/**
 * calculate-rule-summary.ts 연결 예시
 *
 * 1) 통합 교과 평균 환산점수 계산
 *    const integratedAverageScore = commonScore / reflectedCreditSum;
 *    // 실제 프로젝트 로직에 맞게 평균값 정의 필요
 *
 * 2) 현재 rule 에 연결된 score table / rows / binding 로드
 *
 * 3) 최종 점수 덮어쓰기
 *
 *    const resolved = resolveScoreByIntegratedAverageScore({
 *      integratedAverageScore,
 *      rows: scoreTableRows,
 *      binding: {
 *        applyMode: "INTEGRATED_AVERAGE_TO_BASE_SCORE",
 *        sourceMetric: "INTEGRATED_AVERAGE_SCORE",
 *        baseColumn: "SCORE_1000",
 *      },
 *    });
 *
 *    const finalScore = resolved?.finalScore ?? customFormulaScore ?? fallbackFinalScore;
 *
 * 4) 필요하면 summary 에 추가
 *
 *    matchedScoreTableFinalGrade: resolved?.finalGrade ?? null
 *    matchedScoreTableRangeMin: resolved?.matchedRow.minScore ?? null
 *    matchedScoreTableRangeMax: resolved?.matchedRow.maxScore ?? null
 */
