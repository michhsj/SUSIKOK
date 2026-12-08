import { Suspense } from "react";
import { getCurrentUserOrRedirect } from "@/lib/auth/getCurrentUser";
import { hasActiveAnalysisMembership } from "@/lib/membership";
import StrategyPageClient from "../_components/StrategyPageClient";
import StrategyPaymentModal from "../_components/StrategyPaymentModal";
import StrategyPagePrintButton from "../_components/StrategyPagePrintButton";
import StrategyPrintHeader from "../_components/StrategyPrintHeader";
import StrategyRecordTable from "../_components/StrategyRecordTable";
import StrategyMockExamTable from "../_components/StrategyMockExamTable";
import StrategyHakjongFitSection from "../_components/StrategyHakjongFitSection";
import {
  MockExamSummarySection,
  SchoolRecordSummarySection,
} from "../_components/StrategyRecordSummaries";

function StepLabel({ step, title, description }: { step: number; title: string; description: string }) {
  return (
    <div className="strategy-page-heading flex items-start gap-3">
      <span className="strategy-page-badge mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1652d8] text-[13px] font-black text-white">
        {step}
      </span>
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-slate-950">{title}</h2>
        <p className="strategy-page-desc mt-1 text-sm leading-6 text-slate-600">{description}</p>
      </div>
    </div>
  );
}

export default async function StudentStrategyPage() {
  const user = await getCurrentUserOrRedirect();
  const isPaidMember = await hasActiveAnalysisMembership(user.id);

  return (
    <div className="strategy-page-root space-y-8">
      <StrategyPrintHeader />

      <section id="strategy-school-record" className="strategy-page-section space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <StepLabel
            step={1}
            title="내신 성적"
            description="저장된 내신 성적을 6개 학기별로 한눈에 확인할 수 있습니다."
          />
          <StrategyPagePrintButton />
        </div>
        <StrategyRecordTable />
      </section>

      <section id="strategy-school-record-summary" className="strategy-page-section space-y-3">
        <StepLabel
          step={2}
          title="내신 성적 요약"
          description="교과 조합별 평균 등급과 학기별·과목별 추이를 요약해서 보여줍니다."
        />
        <SchoolRecordSummarySection />
      </section>

      <section id="strategy-hakjong-fit" className="strategy-page-section space-y-3">
        <StepLabel
          step={3}
          title="학종 적합성 검사 결과"
          description="최종 완료된 검사 기준으로 3개 영역 결과를 한눈에 확인할 수 있습니다."
        />
        <StrategyHakjongFitSection />
      </section>

      <section id="strategy-mock-exam-record" className="strategy-page-section space-y-3">
        <StepLabel
          step={4}
          title="모의고사 성적"
          description="입력한 모의고사를 회차별로 한눈에 확인할 수 있습니다."
        />
        <StrategyMockExamTable />
      </section>

      <section id="strategy-mock-exam-summary" className="strategy-page-section space-y-3">
        <StepLabel
          step={5}
          title="모의고사 성적 요약"
          description="최근 모의고사, 평균 등급, 성적 추이, 과목별 비교를 요약해서 보여줍니다."
        />
        <MockExamSummarySection />
      </section>

      <section id="strategy-plan" className="strategy-page-section space-y-3">
        <StepLabel
          step={6}
          title="나의 입시 전략"
          description="저장한 모집단위를 우선순위대로 정리해 나의 입시 전략을 확인합니다."
        />
        <StrategyPageClient />
      </section>

      <Suspense fallback={null}>
        <StrategyPaymentModal isPaidMember={isPaidMember} />
      </Suspense>
    </div>
  );
}
