import Link from "next/link";
import { connection } from "next/server";
import { loadTeacherStudentStrategy, type TeacherStrategyData } from "@/lib/teacher-student-strategy";
import { TeacherStudentError } from "@/lib/teacher-student-access";
import SavedStrategyDocument from "./SavedStrategyDocument";
import PrintActions from "./PrintActions";
import styles from "../teacher-admin.module.css";

export type StrategySearchParams = { grade?: string | string[]; class?: string | string[]; studentId?: string | string[] };
export type StrategyPageProps = { searchParams?: Promise<StrategySearchParams> };
export default async function StrategyPageGate({searchParams,print=false}: StrategyPageProps & {print?:boolean}) {
  // Cache Components 환경에서도 인증·이용권·DB 및 시간 의존 처리는 요청 이후에만 수행합니다.
  await connection();
  const params=await Promise.resolve(searchParams);
  const scalar=(v:string|string[]|undefined)=>typeof v==="string"?v:"";
  let data:TeacherStrategyData|null=null;
  let errorMessage="저장 전략을 조회하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  try {data=await loadTeacherStudentStrategy(scalar(params?.grade),scalar(params?.class),scalar(params?.studentId));}
  catch(error){if(error instanceof TeacherStudentError)errorMessage=error.message;}
  // JSX 생성은 try/catch 밖에서 합니다. 오류를 예시 전략이나 저장 0건으로 대체하지 않습니다.
  if(!data)return <main className={styles.strategyPage}><section className={styles.errorPanel}><h1>학생 입시전략을 조회할 수 없습니다.</h1><p role="alert">{errorMessage}</p><small>현재 담임 배정·학생 연결·학생 분석 이용권을 확인한 뒤 다시 조회해 주세요.</small><p><Link href="/teacher-admin">선생님 학생명단으로 돌아가기</Link></p></section></main>;
  if(print)return <main className={styles.printPage}><div className={styles.printInner}><div className={styles.screenOnly}><PrintActions backUrl={data.backUrl}/></div><SavedStrategyDocument data={data}/></div></main>;
  return <main className={styles.strategyPage}><div className={styles.strategyInner}><nav className={styles.toolbar}><Link className={styles.smallButton} href={data.backUrl}>학생명단으로 돌아가기</Link><Link className={styles.primaryButton} href={data.printUrl}>인쇄 화면 열기</Link></nav><SavedStrategyDocument data={data}/></div></main>;
}
