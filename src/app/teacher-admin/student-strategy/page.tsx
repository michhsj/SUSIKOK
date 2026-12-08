import { Suspense } from "react";
import StrategyPageGate, { type StrategyPageProps } from "../_components/StrategyPageGate";
export const metadata={title:"담당 학생 입시전략 | 수시콕"};
export default function TeacherStudentStrategyPage(props:StrategyPageProps){return <Suspense fallback={<main role="status" style={{padding:32}}>학생의 저장 전략을 불러오는 중입니다.</main>}><StrategyPageGate {...props}/></Suspense>;}
