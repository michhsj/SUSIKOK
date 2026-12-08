import fs from "node:fs";
import path from "node:path";
import util from "node:util";
import { pathToFileURL } from "node:url";

const RULE_ID = "cmtebspjr1ey0lcet2y1tsap5";

type AnyRecord = Record<string, unknown>;

function isObject(value: unknown): value is AnyRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toKeyValueSummary(obj: unknown) {
  if (!isObject(obj)) return null;

  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => {
      if (Array.isArray(value)) return [key, `Array(${value.length})`];
      if (isObject(value)) return [key, `Object(${Object.keys(value).length} keys)`];
      return [key, value];
    })
  );
}

function summarizeReflectionCounts(obj: unknown) {
  if (!isObject(obj)) return null;

  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [
      key,
      value === "" ? "(empty)" : value,
    ])
  );
}

async function loadProjectDbClient() {
  const candidates = [
    { file: "./src/lib/prisma.ts", exportNames: ["prisma", "default"] },
    { file: "./src/lib/db.ts", exportNames: ["db", "default", "prisma"] },
    { file: "./lib/prisma.ts", exportNames: ["prisma", "default"] },
    { file: "./lib/db.ts", exportNames: ["db", "default", "prisma"] },
  ];

  for (const candidate of candidates) {
    const absPath = path.resolve(process.cwd(), candidate.file);
    if (!fs.existsSync(absPath)) continue;

    const mod = await import(pathToFileURL(absPath).href);

    for (const exportName of candidate.exportNames) {
      const client = (mod as AnyRecord)?.[exportName];
      if (client) {
        return {
          client,
          loadedFrom: candidate.file,
          exportName,
        };
      }
    }
  }

  throw new Error(
    [
      "DB helper 파일을 찾지 못했습니다.",
      "확인한 경로:",
      " - ./src/lib/prisma.ts",
      " - ./src/lib/db.ts",
      " - ./lib/prisma.ts",
      " - ./lib/db.ts",
    ].join("\n")
  );
}

async function main() {
  console.log("==================================================");
  console.log("[rule-check] UniversityConversionRule rawPayload 점검 시작");
  console.log("[rule-check] RULE_ID:", RULE_ID);
  console.log("==================================================");

  const { client, loadedFrom, exportName } = await loadProjectDbClient();
  const prisma = client as any;

  console.log("[rule-check] DB client loaded from:", loadedFrom);
  console.log("[rule-check] export used:", exportName);

  const rule = await prisma.universityConversionRule.findUnique({
    where: { id: RULE_ID },
    select: {
      id: true,
      version: true,
      isActive: true,
      status: true,
      region: true,
      university: true,
      admissionType: true,
      admissionName: true,
      track: true,
      collegeName: true,
      recruitmentUnit: true,
      updatedAt: true,
      rawPayload: true,
    },
  });

  if (!rule) {
    console.log("[rule-check] 룰을 찾지 못했습니다.");
    process.exit(0);
  }

  const payload = isObject(rule.rawPayload) ? rule.rawPayload : null;
  const switches = isObject(payload?.switches) ? payload.switches : null;

  const commonSubjectSelections = isObject(payload?.commonSubjectSelections)
    ? payload.commonSubjectSelections
    : null;

  const commonUseAllSubjects = isObject(payload?.commonUseAllSubjects)
    ? payload.commonUseAllSubjects
    : null;

  const commonReflectionCounts = isObject(payload?.commonReflectionCounts)
    ? payload.commonReflectionCounts
    : null;

  const careerSubjectSelections = isObject(payload?.careerSubjectSelections)
    ? payload.careerSubjectSelections
    : null;

  const careerReflectionCounts = isObject(payload?.careerReflectionCounts)
    ? payload.careerReflectionCounts
    : null;

  const embeddedScoreTableRows = Array.isArray(payload?.scoreTableRows)
    ? payload.scoreTableRows
    : [];

  const embeddedScoreTableBinding = isObject(payload?.scoreTableBinding)
    ? payload.scoreTableBinding
    : null;

  let externalBinding: any = null;

  if (prisma.universityConversionRuleScoreTableBinding?.findUnique) {
    externalBinding = await prisma.universityConversionRuleScoreTableBinding.findUnique({
      where: { ruleId: RULE_ID },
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
  }

  console.log("[rule-check] 기본 정보");
  console.dir(
    {
      id: rule.id,
      version: rule.version,
      isActive: rule.isActive,
      status: rule.status,
      region: rule.region,
      university: rule.university,
      admissionType: rule.admissionType,
      admissionName: rule.admissionName,
      track: rule.track,
      collegeName: rule.collegeName,
      recruitmentUnit: rule.recruitmentUnit,
      updatedAt: rule.updatedAt,
    },
    { depth: null }
  );

  console.log("==================================================");
  console.log("[rule-check] rawPayload 최상위 key");
  console.dir(payload ? Object.keys(payload) : null, { depth: null });

  console.log("==================================================");
  console.log("[rule-check] 핵심 요약");
  console.dir(
    {
      payloadExists: !!payload,
      includeAttendance_topLevel: payload?.includeAttendance ?? null,
      includeAttendance_switches: switches?.includeAttendance ?? null,
      subjectCalculationMode: payload?.subjectCalculationMode ?? null,
      integratedSelectionMode: payload?.integratedSelectionMode ?? null,
      socialScienceSelectionMode: payload?.socialScienceSelectionMode ?? null,
      commonSelectionMode: payload?.commonSelectionMode ?? null,
      commonTopReflectionCount: payload?.commonTopReflectionCount ?? null,
      commonMaxPerSubjectReflectionCount:
        payload?.commonMaxPerSubjectReflectionCount ?? null,
      includeCommonGeneralSubjects: switches?.includeCommonGeneralSubjects ?? null,
      includeCommonSubjects: switches?.includeCommonSubjects ?? null,
      includeRegularElectiveSubjects:
        switches?.includeRegularElectiveSubjects ?? null,
      includeCareerSelectionSubjects:
        switches?.includeCareerSelectionSubjects ?? null,
      includeSpecializedSubjects: switches?.includeSpecializedSubjects ?? null,
      applyConvertedScore: switches?.applyConvertedScore ?? null,
      applyUnitWeight: switches?.applyUnitWeight ?? null,
      applyCommonWeight: switches?.applyCommonWeight ?? null,
      scoreTableBindingInPayload: embeddedScoreTableBinding,
      scoreTableRowsLengthInPayload: embeddedScoreTableRows.length,
      formulaBodyExists:
        typeof payload?.formulaBody === "string" &&
        payload.formulaBody.trim().length > 0,
    },
    { depth: null }
  );

  console.log("==================================================");
  console.log("[rule-check] commonSubjectSelections");
  console.dir(toKeyValueSummary(commonSubjectSelections), { depth: null });

  console.log("==================================================");
  console.log("[rule-check] commonUseAllSubjects");
  console.dir(toKeyValueSummary(commonUseAllSubjects), { depth: null });

  console.log("==================================================");
  console.log("[rule-check] commonReflectionCounts");
  console.dir(summarizeReflectionCounts(commonReflectionCounts), {
    depth: null,
  });

  console.log("==================================================");
  console.log("[rule-check] careerSubjectSelections");
  console.dir(toKeyValueSummary(careerSubjectSelections), { depth: null });

  console.log("==================================================");
  console.log("[rule-check] careerReflectionCounts");
  console.dir(summarizeReflectionCounts(careerReflectionCounts), {
    depth: null,
  });

  console.log("==================================================");
  console.log("[rule-check] payload.scoreTableBinding");
  console.dir(embeddedScoreTableBinding, { depth: null });

  console.log("==================================================");
  console.log("[rule-check] payload.scoreTableRows sample");
  console.dir(embeddedScoreTableRows.slice(0, 5), { depth: null });

  console.log("==================================================");
  console.log("[rule-check] external universityConversionRuleScoreTableBinding");

  if (!externalBinding) {
    console.log(null);
  } else {
    console.dir(
      {
        ruleId: externalBinding.ruleId ?? null,
        applyMode: externalBinding.applyMode ?? null,
        sourceMetric: externalBinding.sourceMetric ?? null,
        baseColumn: externalBinding.baseColumn ?? null,
        updatedAt: externalBinding.updatedAt ?? null,
        scoreTableId: externalBinding.scoreTable?.id ?? null,
        scoreTableUpdatedAt: externalBinding.scoreTable?.updatedAt ?? null,
        scoreTableRowsLength: Array.isArray(externalBinding.scoreTable?.rows)
          ? externalBinding.scoreTable.rows.length
          : 0,
      },
      { depth: null }
    );

    console.log("--------------------------------------------------");
    console.log("[rule-check] external scoreTable rows sample");
    console.dir(
      Array.isArray(externalBinding.scoreTable?.rows)
        ? externalBinding.scoreTable.rows.slice(0, 5)
        : [],
      { depth: null }
    );
  }

  console.log("==================================================");
  console.log("[rule-check] rawPayload 전체");
  console.log(
    util.inspect(payload, {
      depth: null,
      colors: true,
      maxArrayLength: null,
    })
  );

  console.log("==================================================");
  console.log("[rule-check] 진단 포인트");
  console.dir(
    {
      warning_includeAttendanceMissing:
        (payload?.includeAttendance ?? null) == null &&
        (switches?.includeAttendance ?? null) == null,

      warning_commonSelectionsAllFalse: commonSubjectSelections
        ? Object.values(commonSubjectSelections).every((v) => v === false)
        : true,

      warning_commonReflectionCountsAllEmpty: commonReflectionCounts
        ? Object.values(commonReflectionCounts).every(
            (v) => v == null || String(v).trim() === ""
          )
        : true,

      warning_commonUseAllSubjectsAllFalse: commonUseAllSubjects
        ? Object.values(commonUseAllSubjects).every((v) => v === false)
        : true,

      warning_embeddedScoreTableMissing:
        !embeddedScoreTableBinding && embeddedScoreTableRows.length === 0,

      warning_externalScoreTableMissing:
        !externalBinding ||
        !externalBinding.scoreTable ||
        !Array.isArray(externalBinding.scoreTable.rows) ||
        externalBinding.scoreTable.rows.length === 0,
    },
    { depth: null }
  );

  if (typeof prisma.$disconnect === "function") {
    await prisma.$disconnect();
  }

  console.log("==================================================");
  console.log("[rule-check] 완료");
}

main().catch((e) => {
  console.error("[rule-check] 오류 발생");
  console.error(e);
  process.exit(1);
});
