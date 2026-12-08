import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";

import { prisma } from "@/lib/prisma";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSessionToken,
} from "@/lib/auth/admin-session";

export const runtime = "nodejs";

const REQUIRED_HEADERS = ["교과", "이수구분", "과목명"] as const;

type CatalogRow = {
  subjectGroup: string;
  completionType: string;
  subjectName: string;
  displayOrder: number;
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

function toTrimmedString(value: unknown) {
  return String(value ?? "").trim();
}

function normalizeCatalogRowsFromBuffer(buffer: Buffer): CatalogRow[] {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    throw new Error("엑셀 파일에서 첫 번째 시트를 찾을 수 없습니다.");
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<(string | number | null)[]>(
    worksheet,
    {
      header: 1,
      defval: "",
    }
  );

  if (rawRows.length === 0) {
    throw new Error("엑셀 파일에 데이터가 없습니다.");
  }

  const headerRow = (rawRows[0] ?? []).map((value) => toTrimmedString(value));
  const missingHeaders = REQUIRED_HEADERS.filter(
    (header) => !headerRow.includes(header)
  );

  if (missingHeaders.length > 0) {
    throw new Error(`필수 헤더가 누락되었습니다: ${missingHeaders.join(", ")}`);
  }

  const headerIndexMap = Object.fromEntries(
    headerRow.map((header, index) => [header, index])
  ) as Record<string, number>;

  const rows = rawRows
    .slice(1)
    .map((row, index) => {
      const subjectGroup = toTrimmedString(row?.[headerIndexMap["교과"]]);
      const completionType = toTrimmedString(row?.[headerIndexMap["이수구분"]]);
      const subjectName = toTrimmedString(row?.[headerIndexMap["과목명"]]);

      return {
        subjectGroup,
        completionType,
        subjectName,
        displayOrder: index,
      };
    })
    .filter(
      (row) =>
        row.subjectGroup.length > 0 ||
        row.completionType.length > 0 ||
        row.subjectName.length > 0
    );

  const invalidRow = rows.find(
    (row) => !row.subjectGroup || !row.completionType || !row.subjectName
  );

  if (invalidRow) {
    throw new Error(
      "교과 / 이수구분 / 과목명 중 비어 있는 행이 있습니다. 엑셀 데이터를 확인해 주세요."
    );
  }

  const uniqueRows = new Map<string, CatalogRow>();

  for (const row of rows) {
    const key = [row.subjectGroup, row.completionType, row.subjectName].join("|||");
    if (!uniqueRows.has(key)) {
      uniqueRows.set(key, row);
    }
  }

  return Array.from(uniqueRows.values());
}

async function replaceSubjectCatalog(rows: CatalogRow[]) {
  const uniqueSubjectGroups = Array.from(
    new Set(rows.map((row) => row.subjectGroup))
  );
  const uniqueCompletionTypes = Array.from(
    new Set(rows.map((row) => row.completionType))
  );

  await prisma.$transaction(async (tx) => {
    await tx.studentRecordSubjectCatalog.deleteMany({});

    await tx.subjectGroupOption.updateMany({
      data: {
        isActive: false,
      },
    });

    await tx.completionTypeOption.updateMany({
      data: {
        isActive: false,
      },
    });

    const existingSubjectGroups = await tx.subjectGroupOption.findMany({
      select: {
        id: true,
        name: true,
      },
    });

    const existingSubjectGroupsByName = new Map(
      existingSubjectGroups.map((item) => [toTrimmedString(item.name), item])
    );

    for (const [index, name] of uniqueSubjectGroups.entries()) {
      const found = existingSubjectGroupsByName.get(name);

      if (!found) {
        await tx.subjectGroupOption.create({
          data: {
            name,
            displayOrder: index,
            isActive: true,
          },
        });
        continue;
      }

      await tx.subjectGroupOption.update({
        where: { id: found.id },
        data: {
          isActive: true,
          displayOrder: index,
        },
      });
    }

    const existingCompletionTypes = await tx.completionTypeOption.findMany({
      select: {
        id: true,
        name: true,
      },
    });

    const existingCompletionTypesByName = new Map(
      existingCompletionTypes.map((item) => [toTrimmedString(item.name), item])
    );

    for (const [index, name] of uniqueCompletionTypes.entries()) {
      const found = existingCompletionTypesByName.get(name);

      if (!found) {
        await tx.completionTypeOption.create({
          data: {
            name,
            displayOrder: index,
            isActive: true,
          },
        });
        continue;
      }

      await tx.completionTypeOption.update({
        where: { id: found.id },
        data: {
          isActive: true,
          displayOrder: index,
        },
      });
    }

    await tx.studentRecordSubjectCatalog.createMany({
      data: rows.map((row) => ({
        subjectGroup: row.subjectGroup,
        completionType: row.completionType,
        subjectName: row.subjectName,
        displayOrder: row.displayOrder,
        isActive: true,
      })),
    });
  });

  return {
    subjectGroupCount: uniqueSubjectGroups.length,
    completionTypeCount: uniqueCompletionTypes.length,
    subjectCount: rows.length,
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

    const rows = normalizeCatalogRowsFromBuffer(buffer);

    if (rows.length === 0) {
      return jsonError("가져올 subject catalog 데이터가 없습니다.", 400);
    }

    const replaceResult = await replaceSubjectCatalog(rows);

    return NextResponse.json(
      {
        success: true,
        message:
          "교과 · 과목 업로드가 완료되었습니다. 기존 DB 내용을 비우고 새 파일 기준으로 전체 교체했습니다.",
        data: {
          sourceFileName: file.name,
          reset: true,
          uniqueRows: rows.length,
          subjectGroupCount: replaceResult.subjectGroupCount,
          completionTypeCount: replaceResult.completionTypeCount,
          subjectCount: replaceResult.subjectCount,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[POST /api/admin/uploads/subject-catalog] error:", error);

    return jsonError(
      error instanceof Error
        ? error.message
        : "교과 · 과목 업로드 중 서버 오류가 발생했습니다.",
      500
    );
  }
}
