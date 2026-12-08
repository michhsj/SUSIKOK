-- AlterTable
ALTER TABLE "StudentAdmissionAnalysisResult" ADD COLUMN     "supportBaseLabel" TEXT,
ADD COLUMN     "supportBaseScore70" DOUBLE PRECISION,
ADD COLUMN     "supportGap" DOUBLE PRECISION,
ADD COLUMN     "supportScoreScale" TEXT;

-- CreateIndex
CREATE INDEX "StudentAdmissionAnalysisResult_supportLevel_idx" ON "StudentAdmissionAnalysisResult"("supportLevel");
