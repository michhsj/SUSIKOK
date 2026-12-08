"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "../teacher-admin.module.css";

type TeacherContext = { id: string; email: string; name: string; schoolCode: string; schoolName: string; groups: { key: string; grade: string; subject: "담임"; classes: string[] }[] };
type Student = { id: string; name: string; number: string; linkStatus: "linked" | "not_linked" | "mismatch" | "ambiguous"; message: string; savedCount: number | null; updatedAt: string | null; strategyUrl: string | null };
type Roster = { classInfo: { schoolCode: string; schoolName: string; grade: string; className: string }; students: Student[] };
type Selection = { grade: string; className: string };
const gradeLabel = (g: string) => g === "13" ? "N수생" : `${g}학년`;
function dateLabel(value: string | null) { if (!value) return "최근 저장 정보 없음"; const date=new Date(value);return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}).format(date) : "저장 시각 확인 필요"; }
function isRoster(value: unknown): value is Roster {
  if (!value || typeof value !== "object") return false;
  const r=value as {classInfo?: unknown;students?: unknown};
  if (!r.classInfo || typeof r.classInfo !== "object" || !Array.isArray(r.students)) return false;
  const info=r.classInfo as Record<string,unknown>;
  if (!["schoolCode","schoolName","grade","className"].every(k=>typeof info[k]==="string")) return false;
  return r.students.every(row=>row && typeof row==="object" && ["id","name","number","message"].every(k=>typeof row[k]==="string") && ["linked","not_linked","mismatch","ambiguous"].includes(row.linkStatus) && (row.savedCount===null || typeof row.savedCount==="number"&&Number.isInteger(row.savedCount)&&row.savedCount>=0) && (row.updatedAt===null||typeof row.updatedAt==="string") && (row.strategyUrl===null||typeof row.strategyUrl==="string"&&row.strategyUrl.startsWith("/teacher-admin/student-strategy?")));
}
export default function TeacherRoster({context,error,initialGrade="",initialClass=""}: {context:TeacherContext|null;error:string;initialGrade?:string;initialClass?:string}) {
  const router=useRouter();
  const [selection,setSelection]=useState<Selection|null>(()=>context?.groups.some(g=>g.grade===initialGrade&&g.classes.includes(initialClass))?{grade:initialGrade,className:initialClass}:null);
  const [loading,setLoading]=useState(!!selection);
  const [roster,setRoster]=useState<Roster|null>(null);
  const [message,setMessage]=useState("");
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    if (!selection || !context) return;
    const controller=new AbortController(); let current=true;
    const query=new URLSearchParams({grade:selection.grade,class:selection.className});
    void fetch(`/api/teacher/class-students?${query}`,{cache:"no-store",credentials:"same-origin",signal:controller.signal}).then(async response=>{
      const data:unknown=await response.json();
      if(!response.ok || !data || typeof data!=="object" || !("success" in data) || data.success!==true || !isRoster(data)) throw new Error("학생명단을 조회하지 못했습니다. 유니콕 선생님 로그인과 담당 반 설정을 확인해 주세요.");
      if(data.classInfo.schoolCode!==context.schoolCode || data.classInfo.grade!==selection.grade || data.classInfo.className!==selection.className)throw new Error("선택한 학교·학년·반과 조회 응답이 일치하지 않습니다.");
      if(current){setRoster(data);setMessage("");}
    }).catch((reason:unknown)=>{if(current&&!controller.signal.aborted){setRoster(null);setMessage(reason instanceof Error?reason.message:"학생명단을 조회하지 못했습니다.");}}).finally(()=>{if(current)setLoading(false);});
    return ()=>{current=false;controller.abort();};
  },[selection,context,reload]);
  function choose(grade:string,className:string){setLoading(true);setRoster(null);setMessage("");setSelection({grade,className});setReload(n=>n+1);}
  function retry(){setLoading(true);setRoster(null);setMessage("");setReload(n=>n+1);}
  return <div className={styles.rosterRoot}>
    <section className={styles.assignmentPanel} aria-labelledby="configured-classes-title"><div><h2 id="configured-classes-title">설정된 담당 학년/반</h2><p>유니콕 teacher-me 응답에서 내려온 저장된 설정 중 담임 반만 읽기 전용으로 표시합니다.</p></div>
      {context && !!context.groups.length && <div className={styles.assignmentGroups}>{context.groups.map(group=><div key={group.key} className={styles.assignmentRow}><span className={styles.groupGrade}>{gradeLabel(group.grade)}</span><span className={styles.groupSubject}>담임</span>{group.classes.map(className=><button key={className} type="button" aria-pressed={selection?.grade===group.grade&&selection.className===className} className={selection?.grade===group.grade&&selection.className===className?styles.selectedClass:styles.classButton} onClick={()=>choose(group.grade,className)}>{className}</button>)}</div>)}</div>}
      {error && <div className={styles.warning} role="alert">{error}<button type="button" onClick={()=>router.refresh()}>다시 조회</button></div>}
      {!error && context && !context.groups.length && <p className={styles.muted}>현재 활성 담임 배정이 없습니다. 유니콕에서 담당 학년·반 설정을 확인해 주세요.</p>}
    </section>
    <section className={styles.rosterPanel} aria-labelledby="teacher-roster-title"><header className={styles.panelHeading}><div><h2 id="teacher-roster-title">{selection?`${gradeLabel(selection.grade)} ${selection.className} 학생명단`:"학생명단"}</h2><p>반을 선택하면 학생별 입시전략을 조회하고 출력할 수 있습니다.</p></div>{selection&&<button type="button" disabled={loading} className={styles.smallButton} onClick={retry}>{loading?"조회 중…":"새로고침"}</button>}</header>
      {!selection ? <div className={styles.empty}>위에서 반을 선택해 주세요.</div> : loading ? <div className={styles.empty} role="status">선택한 반의 학생명단을 확인하는 중입니다.</div> : message ? <div className={styles.warning} role="alert">{message}<br/>조회 실패를 학생 0명이나 미저장으로 표시하지 않습니다.</div> : roster ? <>
        <div className={styles.rosterMeta}>{roster.classInfo.schoolName} · {roster.students.length}명 · 수시콕 미연결 학생 포함</div>
        <div className={styles.tableWrap}><table className={styles.rosterTable}><thead><tr><th>번호</th><th>이름</th><th>수시콕 연결</th><th>저장 전략</th><th>최근 저장</th><th>입시전략 조회·출력</th></tr></thead><tbody>{roster.students.map(student=><tr key={student.id}><td>{student.number||"—"}</td><td className={styles.studentName}>{student.name||"이름 미지정"}</td><td><span className={student.linkStatus==="linked"?styles.good:styles.neutral}>{student.linkStatus==="linked"?"연결 완료":student.linkStatus==="not_linked"?"미연결":student.linkStatus==="ambiguous"?"중복 연결 확인":"소속·상태 확인"}</span>{student.linkStatus!=="linked"&&<small className={styles.linkMessage}>{student.message}</small>}</td><td>{student.savedCount===null?"확인 불가":`${student.savedCount}건`}</td><td>{student.linkStatus==="linked"?dateLabel(student.updatedAt):"확인 불가"}</td><td>{student.strategyUrl?<Link className={styles.primaryButton} href={student.strategyUrl}>입시전략 조회·출력</Link>:<span className={styles.muted}>연결 확인 필요</span>}</td></tr>)}{!roster.students.length&&<tr><td colSpan={6} className={styles.empty}>선택한 반의 학생명단이 없습니다.</td></tr>}</tbody></table></div>
        <p className={styles.footnote}>학생명단과 반 배정은 유니콕, 저장 전략은 수시콕 기준입니다. 수시콕 학생 테이블에는 반 필드가 없으므로 반 권한은 유니콕의 현재 담임명단으로 검증합니다. 상세 조회·인쇄 시 학생 연결과 분석 이용권을 다시 확인합니다.</p>
      </> : null}
    </section>
  </div>;
}
