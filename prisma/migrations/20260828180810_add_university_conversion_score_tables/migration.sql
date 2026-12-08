-- DropForeignKey
ALTER TABLE "UniversityConversionRuleScoreTableBinding" DROP CONSTRAINT "UniversityConversionRuleScoreTableBinding_scoreTableId_fkey";

-- AlterTable
ALTER TABLE "UniversityConversionScoreTableRow" ALTER COLUMN "sortOrder" SET DEFAULT 0;

-- AddForeignKey
ALTER TABLE "UniversityConversionRuleScoreTableBinding" ADD CONSTRAINT "UniversityConversionRuleScoreTableBinding_scoreTableId_fkey" FOREIGN KEY ("scoreTableId") REFERENCES "UniversityConversionScoreTable"("id") ON DELETE CASCADE ON UPDATE CASCADE;
