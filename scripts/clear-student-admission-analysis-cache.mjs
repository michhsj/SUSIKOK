import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({});

async function main() {
  console.log("[clear] StudentAdmissionAnalysisResult 캐시 삭제 시작");

  const beforeTotal = await prisma.studentAdmissionAnalysisResult.count();

  const beforeV5 = await prisma.studentAdmissionAnalysisResult.count({
    where: {
      calculationMemo: {
        contains: "FINAL_SCORE_V5",
      },
    },
  });

  const beforeV6 = await prisma.studentAdmissionAnalysisResult.count({
    where: {
      calculationMemo: {
        contains: "FINAL_SCORE_V6",
      },
    },
  });

  const beforeV7 = await prisma.studentAdmissionAnalysisResult.count({
    where: {
      calculationMemo: {
        contains: "FINAL_SCORE_V7",
      },
    },
  });

  console.log("[clear] 삭제 전 전체 건수:", beforeTotal);
  console.log("[clear] 삭제 전 V5 건수:", beforeV5);
  console.log("[clear] 삭제 전 V6 건수:", beforeV6);
  console.log("[clear] 삭제 전 V7 건수:", beforeV7);

  const deleted = await prisma.studentAdmissionAnalysisResult.deleteMany({});

  console.log("[clear] 삭제된 건수:", deleted.count);

  const afterTotal = await prisma.studentAdmissionAnalysisResult.count();

  console.log("[clear] 삭제 후 전체 건수:", afterTotal);
  console.log("[clear] 완료");
}

main()
  .catch((error) => {
    console.error("[clear] 오류 발생");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
