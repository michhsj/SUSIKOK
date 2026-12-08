export type ScoreTableTargetValues = {
  region: string;
  university: string;
  admissionType: string;
  admissionName: string;
  track: string;
  collegeName: string;
  recruitmentUnit: string;
};

export type ScoreTableUploadMetadataPayload = {
  table: {
    code: string;
    name: string;
    description?: string;
    sourceType: "excel";
  };
  binding: {
    applyMode: "INTEGRATED_AVERAGE_TO_BASE_SCORE";
    sourceMetric: "INTEGRATED_AVERAGE_SCORE";
    baseColumn: "SCORE_1000" | "SCORE_700" | "SCORE_400" | "SCORE_200" | "SCORE_150";
  };
  targetValues: ScoreTableTargetValues;
  excelParseOptions: {
    sheetName?: string;
    headerRowIndex?: number;
    dataStartRowIndex?: number;
  };
};

export type ScoreTableUploadRow = {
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

export type ScoreTableUploadApiResponse = {
  success: boolean;
  message: string;
  data?: {
    scoreTableId: string;
    bindingId: string;
    importedRowCount: number;
    targetValues: ScoreTableTargetValues;
  };
  fieldErrors?: Record<string, string>;
};

/**
 * HTTP contract
 * POST /api/admin/university-conversion/score-tables/import
 * Content-Type: multipart/form-data
 *
 * fields:
 * - file: File (.xlsx)
 * - metadata: JSON.stringify(ScoreTableUploadMetadataPayload)
 */
export const exampleUploadMetadata: ScoreTableUploadMetadataPayload = {
  table: {
    code: "student-record-table-4-2027",
    name: "반영과목 평균 환산점수 기준득점표",
    description:
      "문서 4번 표. 반영과목 평균 환산점수 구간에 따른 최종등급 및 기준득점 매핑",
    sourceType: "excel",
  },
  binding: {
    applyMode: "INTEGRATED_AVERAGE_TO_BASE_SCORE",
    sourceMetric: "INTEGRATED_AVERAGE_SCORE",
    baseColumn: "SCORE_1000",
  },
  targetValues: {
    region: "서울",
    university: "예시대학교",
    admissionType: "학생부교과",
    admissionName: "일반전형",
    track: "인문",
    collegeName: "인문대학",
    recruitmentUnit: "국어국문학과",
  },
  excelParseOptions: {
    sheetName: "score_table",
    headerRowIndex: 1,
    dataStartRowIndex: 2,
  },
};

export const multipartExample = {
  method: "POST",
  url: "/api/admin/university-conversion/score-tables/import",
  body: {
    file: "<xlsx binary>",
    metadata: JSON.stringify(exampleUploadMetadata),
  },
};
