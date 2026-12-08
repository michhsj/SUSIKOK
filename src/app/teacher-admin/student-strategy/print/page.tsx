import { Suspense } from "react";
import StrategyPageGate, { type StrategyPageProps } from "../../_components/StrategyPageGate";
export const metadata={title:"담당 학생 입시전략 인쇄 | 수시콕"};
export default function TeacherStudentStrategyPrintPage(props:StrategyPageProps){return <Suspense fallback={<main role="status" style={{padding:32}}>인쇄할 저장 전략의 권한을 확인하는 중입니다.</main>}><StrategyPageGate {...props} print/></Suspense>;}
