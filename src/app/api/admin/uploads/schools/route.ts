import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";

import { prisma } from "@/lib/prisma";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSessionToken,
} from "@/lib/auth/admin-session";

export const runtime = "nodejs";

const REQUIRED_HEADERS = ["sido", "sigungu", "schoolName", "schoolCode"] as const;

type RequiredHeader = (typeof REQUIRED_HEADERS)[number];
type ExcelCell = string | number | boolean | Date | null | undefined;
type ExcelRow = ExcelCell[];

type SchoolUploadRow = {
  sido: string;
  sigungu: string;
  schoolName: string;
  schoolCode: string;
};

function jsonError(message: string, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}

function getAdminSession(request: NextRequest) {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    return verifyAdminSessionToken(token);
  } catch {
    return null;
  }
}

function normalizeText(value: ExcelCell): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function toRequiredString(value: ExcelCell, label: string): string {
  const text = normalizeText(value);
  if (!text) {
    throw new Error(`${label} 값이 비어 있습니다.`);
  }
  return text;
}

function buildHeaderIndexMap(headerRow: ExcelRow) {
  const headerMap = new Map<string, number>();

  headerRow.forEach((cell, index) => {
    const header = normalizeText(cell);
    if (header) {
      headerMap.set(header, index);
    }
  });

  for (const header of REQUIRED_HEADERS) {
    if (!headerMap.has(header)) {
      throw new Error(`필수 헤더가 누락되었습니다: ${header}`);
    }
  }

  return headerMap;
}

function getCellValue(row: ExcelRow, headerMap: Map<string, number>, header: RequiredHeader) {
  const index = headerMap.get(header);
  if (index === undefined) return "";
  return row[index];
}

function isEmptyRow(row: ExcelRow) {
  return row.every((cell) => normalizeText(cell) === "");
}

function normalizeSchoolRow(
  row: ExcelRow,
  headerMap: Map<string, number>,
  rowNumber: number
): SchoolUploadRow {
  return {
    sido: toRequiredString(getCellValue(row, headerMap, "sido"), `${rowNumber}행 sido`),
    sigungu: toRequiredString(
      getCellValue(row, headerMap, "sigungu"),
      `${rowNumber}행 sigungu`
    ),
    schoolName: toRequiredString(
      getCellValue(row, headerMap, "schoolName"),
      `${rowNumber}행 schoolName`
    ),
    schoolCode: toRequiredString(
      getCellValue(row, headerMap, "schoolCode"),
      `${rowNumber}행 schoolCode`
    ),
  };
}

export async function POST(request: NextRequest) {
  const adminSession = getAdminSession(request);

  if (!adminSession) {
    return jsonError("관리자 인증이 필요합니다.", 401);
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return jsonError("업로드할 파일이 필요합니다.", 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];

    if (!firstSheetName) {
      return jsonError("업로드 파일에서 첫 번째 시트를 찾을 수 없습니다.", 400);
    }

    const worksheet = workbook.Sheets[firstSheetName];
    if (!worksheet) {
      return jsonError("첫 번째 시트를 읽을 수 없습니다.", 400);
    }

    const matrix = XLSX.utils.sheet_to_json<ExcelRow>(worksheet, {
      header: 1,
      raw: false,
      defval: "",
      blankrows: false,
    });

    if (matrix.length < 2) {
      return jsonError("헤더 또는 데이터가 없는 파일입니다.", 400);
    }

    const headerRow = matrix[0] ?? [];
    const headerMap = buildHeaderIndexMap(headerRow);
    const rawDataRows = matrix.slice(1).filter((row) => !isEmptyRow(row));

    if (rawDataRows.length === 0) {
      return jsonError("업로드할 학교 데이터가 없습니다.", 400);
    }

    const normalizedRows = rawDataRows.map((row, index) =>
      normalizeSchoolRow(row, headerMap, index + 2)
    );

    const duplicateSchoolCodes = new Set<string>();
    const seenSchoolCodes = new Set<string>();

    for (const row of normalizedRows) {
      if (seenSchoolCodes.has(row.schoolCode)) {
        duplicateSchoolCodes.add(row.schoolCode);
      }
      seenSchoolCodes.add(row.schoolCode);
    }

    if (duplicateSchoolCodes.size > 0) {
      return jsonError(
        `중복 schoolCode가 있습니다: ${Array.from(duplicateSchoolCodes).sort().join(", ")}`,
        400
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.updateMany({
        where: {
          schoolId: {
            not: null,
          },
        },
        data: {
          schoolId: null,
        },
      });

      await tx.school.deleteMany({});

      await tx.school.createMany({
        data: normalizedRows.map((row) => ({
          sido: row.sido,
          sigungu: row.sigungu,
          schoolName: row.schoolName,
          schoolCode: row.schoolCode,
          isActive: true,
        })),
      });
    });

    return NextResponse.json(
      {
        success: true,
        message: "기존 학교 DB 내용을 삭제하고 업로드한 파일 내용으로 교체했습니다.",
        data: {
          sourceFileName: file.name,
          totalRows: rawDataRows.length,
          inserted: normalizedRows.length,
          clearedUserSchoolLinks: true,
          headers: REQUIRED_HEADERS,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[POST /api/admin/uploads/schools] error:", error);

    return jsonError(
      error instanceof Error
        ? error.message
        : "학교 업로드 중 서버 오류가 발생했습니다.",
      500
    );
  }
}
