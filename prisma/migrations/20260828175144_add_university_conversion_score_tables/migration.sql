-- CreateEnum
CREATE TYPE "UniversityConversionScoreTableApplyMode" AS ENUM ('NONE', 'INTEGRATED_AVERAGE_TO_BASE_SCORE');

-- CreateEnum
CREATE TYPE "UniversityConversionScoreTableBaseColumn" AS ENUM ('SCORE_1000', 'SCORE_700', 'SCORE_400', 'SCORE_200', 'SCORE_150');

-- CreateEnum
CREATE TYPE "UniversityConversionScoreTableSourceMetric" AS ENUM ('INTEGRATED_AVERAGE_SCORE');

-- CreateTable
CREATE TABLE "UniversityConversionScoreTable" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'excel',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UniversityConversionScoreTable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UniversityConversionScoreTableRow" (
    "id" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "minScore" DECIMAL(4,2) NOT NULL,
    "maxScore" DECIMAL(4,2) NOT NULL,
    "finalGrade" DECIMAL(3,1) NOT NULL,
    "score1000" DECIMAL(8,2) NOT NULL,
    "score700" DECIMAL(8,2) NOT NULL,
    "score400" DECIMAL(8,2) NOT NULL,
    "score200" DECIMAL(8,2) NOT NULL,
    "score150" DECIMAL(8,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UniversityConversionScoreTableRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UniversityConversionRuleScoreTableBinding" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "scoreTableId" TEXT NOT NULL,
    "applyMode" "UniversityConversionScoreTableApplyMode" NOT NULL DEFAULT 'NONE',
    "sourceMetric" "UniversityConversionScoreTableSourceMetric" NOT NULL DEFAULT 'INTEGRATED_AVERAGE_SCORE',
    "baseColumn" "UniversityConversionScoreTableBaseColumn" NOT NULL DEFAULT 'SCORE_1000',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UniversityConversionRuleScoreTableBinding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UniversityConversionScoreTable_code_key" ON "UniversityConversionScoreTable"("code");

-- CreateIndex
CREATE INDEX "UniversityConversionScoreTable_isActive_idx" ON "UniversityConversionScoreTable"("isActive");

-- CreateIndex
CREATE INDEX "UniversityConversionScoreTableRow_tableId_minScore_maxScore_idx" ON "UniversityConversionScoreTableRow"("tableId", "minScore", "maxScore");

-- CreateIndex
CREATE UNIQUE INDEX "UniversityConversionScoreTableRow_tableId_sortOrder_key" ON "UniversityConversionScoreTableRow"("tableId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "UniversityConversionRuleScoreTableBinding_ruleId_key" ON "UniversityConversionRuleScoreTableBinding"("ruleId");

-- CreateIndex
CREATE INDEX "UniversityConversionRuleScoreTableBinding_scoreTableId_idx" ON "UniversityConversionRuleScoreTableBinding"("scoreTableId");

-- AddForeignKey
ALTER TABLE "UniversityConversionScoreTableRow" ADD CONSTRAINT "UniversityConversionScoreTableRow_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "UniversityConversionScoreTable"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniversityConversionRuleScoreTableBinding" ADD CONSTRAINT "UniversityConversionRuleScoreTableBinding_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "UniversityConversionRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniversityConversionRuleScoreTableBinding" ADD CONSTRAINT "UniversityConversionRuleScoreTableBinding_scoreTableId_fkey" FOREIGN KEY ("scoreTableId") REFERENCES "UniversityConversionScoreTable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
