import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({});

async function main() {
  console.log("[check] StudentAdmissionAnalysisResult 상태 점검 시작");

  const totalCount = await prisma.studentAdmissionAnalysisResult.count();

  const v5Count = await prisma.studentAdmissionAnalysisResult.count({
    where: {
      calculationMemo: {
        contains: "FINAL_SCORE_V5",
      },
    },
  });

  const v6Count = await prisma.studentAdmissionAnalysisResult.count({
    where: {
      calculationMemo: {
        contains: "FINAL_SCORE_V6",
      },
    },
  });

  const v7Count = await prisma.studentAdmissionAnalysisResult.count({
    where: {
      calculationMemo: {
        contains: "FINAL_SCORE_V7",
      },
    },
  });

  const missingSupportLevelCount = await prisma.studentAdmissionAnalysisResult.count({
    where: {
      supportLevel: null,
    },
  });

  const zeroConvertedScoreCount = await prisma.studentAdmissionAnalysisResult.count({
    where: {
      convertedScore: 0,
    },
  });

  const nullConvertedScoreCount = await prisma.studentAdmissionAnalysisResult.count({
    where: {
      convertedScore: null,
    },
  });

  const latestRows = await prisma.studentAdmissionAnalysisResult.findMany({
    orderBy: {
      updatedAt: "desc",
    },
    take: 20,
    select: {
      id: true,
      userId: true,
      admissionResultId: true,
      convertedScore: true,
      supportLevel: true,
      calculatedAt: true,
      calculationMemo: true,
      updatedAt: true,
    },
  });

  console.log("==================================================");
  console.log("[check] 전체 건수:", totalCount);
  console.log("[check] FINAL_SCORE_V5 건수:", v5Count);
  console.log("[check] FINAL_SCORE_V6 건수:", v6Count);
  console.log("[check] FINAL_SCORE_V7 건수:", v7Count);
  console.log("[check] supportLevel 비어있는 건수:", missingSupportLevelCount);
  console.log("[check] convertedScore = 0 건수:", zeroConvertedScoreCount);
  console.log("[check] convertedScore = null 건수:", nullConvertedScoreCount);
  console.log("==================================================");
  console.log("[check] 최신 20건");
  console.dir(latestRows, { depth: null });
  console.log("==================================================");
  console.log("[check] 완료");
}

main()
  .catch((error) => {
    console.error("[check] 오류 발생");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
