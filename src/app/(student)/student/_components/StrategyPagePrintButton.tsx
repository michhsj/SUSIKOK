"use client";

/**
 * 나의 입시 전략 페이지 전체를 인쇄합니다.
 * 화면 구성 순서(내신 성적 → 내신 요약 → 모의고사 성적 → 모의고사 요약 → 나의 입시 전략)를
 * 그대로 A4 로 출력합니다.
 */
export default function StrategyPagePrintButton() {
  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page {
                size: A4 portrait;
                margin: 4mm 6mm;
              }

              html,
              body {
                background: #ffffff !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }

              /* 사이트 상단 GNB(파란 그라데이션 메뉴바)와 사이드바를 인쇄에서 제거 */
              header,
              nav,
              aside,
              .site-header,
              .main-header,
              .gnb,
              [class*="MainHeader"],
              [class*="SideBar"],
              [class*="Sidebar"] {
                display: none !important;
              }

              /* 헤더가 차지하던 상단 여백 제거 */
              main {
                padding-top: 0 !important;
                margin-top: 0 !important;
              }

              .strategy-print-hide,
              .strategy-print-drop-indicator,
              .strategy-page-badge,
              .strategy-page-desc {
                display: none !important;
              }

              /* ── 섹션 제목: 좌측 굵은 액센트 바 + 얇은 구분선 ── */
              .strategy-page-heading {
                display: block !important;
                margin: 0 0 3.5mm 0 !important;
                padding: 0 0 2mm 3mm !important;
                border-left: 3pt solid #1d4ed8 !important;
                border-bottom: 0.6pt solid #cbd5e1 !important;
                break-after: avoid !important;
                page-break-after: avoid !important;
              }

              .strategy-page-heading h2 {
                font-size: 14px !important;
                font-weight: 800 !important;
                letter-spacing: 0.01em !important;
                color: #0b1f44 !important;
                line-height: 1.25 !important;
              }

              /* ── 페이지 나눔 ── */
              /* 1페이지: 내신 성적 표 + 내신 성적 요약 */
              #strategy-school-record,
              #strategy-school-record-summary {
                break-before: auto !important;
                page-break-before: auto !important;
              }

              /* 2페이지: 학종 적합성 검사 결과 + 모의고사 성적 + 모의고사 성적 요약 */
              #strategy-hakjong-fit {
                break-before: page !important;
                page-break-before: always !important;
              }

              #strategy-mock-exam-record,
              #strategy-mock-exam-summary {
                break-before: auto !important;
                page-break-before: auto !important;
                break-after: auto !important;
                page-break-after: auto !important;
              }

              /* 3페이지부터: 나의 입시 전략 */
              #strategy-plan {
                break-before: page !important;
                page-break-before: always !important;
              }

              /* 저장한 모집단위: 카드 크기는 그대로 두고, 페이지에 최대한 채워 넣습니다.
                 StrategyPageClient 에 남아 있는 강제 페이지 넘김/높이 고정 규칙을 모두 무효화합니다. */
              .strategy-print-card,
              .strategy-print-card:nth-child(n),
              .strategy-print-card:nth-of-type(n) {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
                break-after: auto !important;
                page-break-after: auto !important;
                break-before: auto !important;
                page-break-before: auto !important;
                height: auto !important;
                min-height: 0 !important;
                max-height: none !important;
                overflow: visible !important;
                margin: 0 0 3mm 0 !important;
                box-shadow: none !important;
              }

              .strategy-print-card-inner {
                transform: none !important;
                width: 100% !important;
              }

              .strategy-print-card-list {
                padding: 0 !important;
                gap: 0 !important;
                display: block !important;
              }

              .strategy-print-card-body,
              .strategy-print-card table,
              .strategy-print-card svg {
                max-height: none !important;
              }

              /* 화면과 동일한 좌우 폭/열 배치를 인쇄에서도 유지합니다. */
              main,
              .strategy-page-section,
              .strategy-print-2col,
              .strategy-print-4col {
                width: 100% !important;
                max-width: none !important;
                margin-left: 0 !important;
                margin-right: 0 !important;
              }

              /* 화면과 같은 2열/4열 배치를 세로 용지 폭에 맞춰 그대로 축소합니다.
                 zoom 은 레이아웃 폭 자체를 넓혀주므로(748px / 0.6 ≈ 1246px)
                 화면에서 보던 좌우 배치가 유지된 채 전체적으로 작아집니다. */
              .strategy-page-root {
                zoom: 0.6 !important;
                width: 100% !important;
                max-width: none !important;
              }

              .strategy-print-2col {
                display: grid !important;
                grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                column-gap: 8px !important;
              }

              .strategy-print-4col {
                display: grid !important;
                grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
                column-gap: 8px !important;
              }

              /* 표가 잘리지 않고 폭에 맞춰 줄어들도록 */
              .strategy-page-section table {
                width: 100% !important;
                min-width: 0 !important;
                table-layout: fixed !important;
              }

              .strategy-page-section .overflow-x-auto {
                overflow: visible !important;
              }

              .strategy-page-section {
                break-inside: auto;
                page-break-inside: auto;
              }

              /* 대시보드 요약 카드의 두꺼운 파란 테두리/그라데이션을 인쇄에서는 제거 */
              .strategy-print-flat,
              .strategy-print-flat * {
                border-color: #e2e8f0 !important;
                box-shadow: none !important;
              }

              .strategy-print-flat {
                background: #ffffff !important;
              }

              .strategy-print-card {
                break-inside: avoid;
                page-break-inside: avoid;
              }
            }
          `,
        }}
      />

      <button
        type="button"
        onClick={() => window.print()}
        className="strategy-print-hide inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-[#1652d8] bg-[linear-gradient(135deg,#1e3a8a_0%,#2563eb_100%)] px-4 text-sm font-extrabold text-white shadow-[0_2px_8px_rgba(22,82,216,0.32)] transition hover:border-[#1e40af] hover:bg-[linear-gradient(135deg,#172554_0%,#1d4ed8_100%)] hover:shadow-[0_4px_12px_rgba(22,82,216,0.42)] active:translate-y-px"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 9V2h12v7" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <path d="M6 14h12v8H6z" />
        </svg>
        프린트
      </button>
    </>
  );
}
