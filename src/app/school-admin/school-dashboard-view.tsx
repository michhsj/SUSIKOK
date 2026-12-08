"use client";
// [수시콕] src/app/school-admin/school-dashboard-view.tsx — 학교 소속 조회 전용
import Link from "next/link";
import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SchoolDashboardData, SchoolTeacher } from "@/lib/school-dashboard-types";
import styles from "./school-dashboard.module.css";
const gradeLabel = (g: string) => g === "13" ? "N수생" : g ? `${g}학년` : "학년 미지정";
const dateLabel = (iso: string | null) => { if (!iso) return "—"; const date = new Date(iso); return Number.isNaN(date.getTime()) ? "확인 필요" : new Intl.DateTimeFormat("ko-KR", {timeZone:"Asia/Seoul",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).format(date); };
const compare = (a: string,b: string) => a.localeCompare(b,"ko",{numeric:true});
const same = (a: {grade:string;className:string},g:string,c:string) => a.grade===g && a.className===c;
const linkLabel = {linked:"연결 완료",not_linked:"미연결",mismatch:"소속·상태 확인",ambiguous:"중복 연결 확인",unavailable:"조회 불가"};
export default function SchoolDashboardView({data,logoutAction}: {data:SchoolDashboardData;logoutAction:()=>Promise<void>}) {
  const router=useRouter();
  const [pending,startTransition]=useTransition();
  const [tab,setTab]=useState<"students"|"teachers">("students");
  const [grade,setGrade]=useState("");
  const [className,setClassName]=useState("");
  const [search,setSearch]=useState("");
  const [page,setPage]=useState(1);
  const classes=useMemo(()=>{
    const map=new Map<string,{grade:string;className:string;count:number}>();
    for(const s of data.students){ if(!s.grade || !s.className) continue; const key=s.grade+"::"+s.className; const item=map.get(key)??{grade:s.grade,className:s.className,count:0};item.count++;map.set(key,item); }
    for(const t of data.teachers) if(t.active) for(const a of t.assignments) if(a.active!==false && a.grade && a.className){const key=a.grade+"::"+a.className;if(!map.has(key))map.set(key,{grade:a.grade,className:a.className,count:0});}
    return [...map.values()].sort((a,b)=>compare(a.grade,b.grade)||compare(a.className,b.className));
  },[data]);
  const grades=useMemo(()=>[...new Set([...data.students.map(s=>s.grade),...classes.map(c=>c.grade)].filter(Boolean))].sort(compare),[data,classes]);
  const filtered=data.students.filter(s=>(!grade||s.grade===grade)&&(!className||s.className===className)&&(!search.trim()||s.name.toLowerCase().includes(search.trim().toLowerCase())||s.number.includes(search.trim())));
  const totalPages=Math.max(1,Math.ceil(filtered.length/10)), currentPage=Math.min(page,totalPages);
  const visible=filtered.slice((currentPage-1)*10,currentPage*10);
  const filteredTeachers=data.teachers.filter(t=>(!grade&&!className)||t.assignments.some(a=>(!grade||a.grade===grade)&&(!className||a.className===className)));
  const homerooms=(g:string,c:string)=>data.teachers.filter(t=>t.active&&t.assignments.some(a=>same(a,g,c)&&a.subject==="담임"&&a.active===true));
  const assignmentComplete=!data.teacherError && data.teachers.every(t=>!t.active || (t.assignmentsKnown && t.assignments.every(a=>a.active!==null&&!!a.subject)));
  const missing=assignmentComplete ? classes.filter(c=>homerooms(c.grade,c.className).length===0).length : null;
  const selectedTeachers=grade&&className ? data.teachers.filter(t=>t.active&&t.assignments.some(a=>same(a,grade,className))) : [];
  function chooseGrade(value:string){setGrade(value);setClassName("");setPage(1);}
  function chooseClass(value:string){setClassName(value);setPage(1);}
  function teacherLabel(t:SchoolTeacher){return t.assignmentsKnown ? t.assignments.map(a=>`${gradeLabel(a.grade)} ${a.className} · ${a.subject||"배정 구분 미제공"}${a.active===null?" (상태 확인 필요)":""}`).join(", ")||"배정 없음" : "배정 정보 확인 필요";}
  const gradeCounts=["1","2","3"].map(g=>data.students.filter(s=>s.grade===g).length);
  return <div className={styles.shell}>
    <header className={styles.siteHeader}><div className={styles.siteHeaderInner}>
      <Link href="/school-admin" className={styles.logoLink} aria-label="수시콕 학교관리자 대시보드 홈">
        <Image src="/logo/susikok-logo-v2.png" alt="수시콕 로고" width={227} height={72} className={styles.logoImage} sizes="227px" />
      </Link>
      <div className={styles.headerIdentity}>
        <div className={styles.identityChip}><span className={styles.schoolAvatar} aria-hidden="true">학</span><div className={styles.identityText}><strong>{data.school.name}</strong><small>학교관리자</small></div></div>
        <div className={styles.identityChip}><span className={styles.adminAvatar} aria-hidden="true">{data.administrator.name.trim().slice(0,1)||"관"}</span><div className={styles.identityText}><strong>{data.administrator.name||"학교관리자"}</strong><small>{data.administrator.email}</small></div></div>
        <form action={logoutAction}><button className={styles.logoutButton} type="submit">로그아웃</button></form>
      </div>
    </div></header>
    <main className={styles.main} aria-busy={pending}>
      <section className={styles.summaryHero} aria-labelledby="school-dashboard-title">
        <div className={styles.heroCopy}>
          <span className={styles.summaryBadge}>SCHOOL ADMIN</span>
          <div className={styles.heroTitleRow}>
            <h1 id="school-dashboard-title">학교관리자 대시보드</h1>
            <a className={styles.unikokButton} href={`${(process.env.NEXT_PUBLIC_UNIKOK_BASE_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "")}/school-admin`}>유니콕 학교관리자 대시보드로 이동</a>
          </div>
          <p>{data.school.name} · {data.administrator.name||"학교관리자"}</p>
          <div className={styles.heroRefresh}>
            <button className={styles.heroRefreshButton} type="button" onClick={()=>startTransition(()=>router.refresh())} disabled={pending}>{pending?"조회 중…":"↻ 새로고침"}</button>
            <small>최근 조회 {dateLabel(data.fetchedAt)} (한국시간)</small>
          </div>
        </div>
      </section>
      <section className={styles.stats} aria-label="학교 전체 가입 현황">
        <article className={styles.stat}><span>전체 가입 학생</span><strong>{data.students.length.toLocaleString()}<small>명</small></strong><small>유니콕 학교 소속 가입자 · 비활성 포함</small></article>
        <article className={styles.stat}><span>1학년 / 2학년 / 3학년</span><strong className={styles.gradeCounts}>{gradeCounts.join(" / ")}</strong><small>학년별 가입 학생 수 · 기타 학년은 전체에 포함</small></article>
        <article className={styles.stat}><span>등록 선생님</span><strong>{data.teacherError?"확인 필요":data.teachers.length.toLocaleString()}<small>{data.teacherError?"":"명"}</small></strong><small>{data.teacherError?"원본 조회 실패":"유니콕 등록 정보 · 비활성 포함"}</small></article>
        <article className={styles.stat}><span>담임 미배정 반</span><strong className={styles.amber}>{missing===null?"확인 필요":`${missing}개 반`}</strong><small>가입 학생·배정 정보에서 확인된 반 기준</small></article>
      </section>
      {data.teacherError&&<div className={styles.warning} role="alert">{data.teacherError}</div>}
      {data.usageError&&<div className={styles.warning} role="alert">{data.usageError}</div>}
      <section className={styles.card}>
        <div className={styles.tabs} role="tablist" aria-label="학교 현황 분류">{([ ["students","학생 현황"],["teachers","선생님 배정"] ] as const).map(([key,label])=><button key={key} id={`school-tab-${key}`} role="tab" aria-selected={tab===key} aria-controls="school-panel" onClick={()=>setTab(key)}>{label}</button>)}</div>
        <div id="school-panel" role="tabpanel" aria-labelledby={`school-tab-${tab}`}>
        <div className={styles.filters}>
          <div className={styles.filterLine}><strong>학년</strong><div className={styles.pills}><button type="button" aria-pressed={!grade} onClick={()=>chooseGrade("")}>전체</button>{grades.map(g=><button type="button" key={g} aria-pressed={grade===g} onClick={()=>chooseGrade(g)}>{gradeLabel(g)}</button>)}</div></div>
          <div className={styles.filterLine}><strong>반</strong><div className={styles.pills}><button type="button" aria-pressed={!className} onClick={()=>chooseClass("")}>전체 반</button>{classes.filter(c=>!grade||c.grade===grade).map(c=><button type="button" key={`${c.grade}-${c.className}`} aria-pressed={grade===c.grade&&className===c.className} onClick={()=>{setGrade(c.grade);chooseClass(c.className);}}>{!grade?gradeLabel(c.grade)+" ":""}{c.className} <small>{c.count}명</small></button>)}</div></div>
          {tab==="students"&&<label className={styles.search}><span>학생 검색</span><input type="search" placeholder="이름 또는 번호 검색" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} /></label>}
        </div>
        {tab==="students"&&<>
          <div className={styles.classInfo}><strong>{grade?gradeLabel(grade):"전체 학년"} {className||"전체 반"}</strong><span className={styles.pill}>검색 결과 {filtered.length}명</span>
            {grade&&className&&<span>확인된 담임: {data.teacherError?"조회 불가":homerooms(grade,className).map(t=>t.name).join(", ")||(assignmentComplete?"미배정":"배정 구분 확인 필요")}</span>}
            {selectedTeachers.length>0&&<span>배정 선생님: {selectedTeachers.map(t=>t.name).join(" · ")}</span>}
            <small>선생님 등록·담당 반 변경은 유니콕에서 관리합니다.</small></div>
          <div className={styles.sectionTitle}><h2>학생명단</h2><span>{filtered.length}명 · 수시콕 미연결 학생 포함</span></div>
          <div className={`${styles.tableWrap} ${styles.studentTableWrap}`}><table className={styles.studentTable}><colgroup>{[15,5,10,9,16,11,11,23].map((width,i)=><col key={i} style={{width:`${width}%`}} />)}</colgroup><thead><tr>{["학년·반","번호","이름","계정 상태","수시콕 연결","성적 저장","저장 모집단위","최근 전략 저장"].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
            {visible.map(s=><tr key={s.id}>
              <td title={`${gradeLabel(s.grade)} ${s.className||"반 미지정"}`}><span className={styles.gradeClassText}>{gradeLabel(s.grade)} {s.className||"반 미지정"}</span></td>
              <td title={s.number||"—"}>{s.number||"—"}</td>
              <td className={styles.name} title={s.name||"이름 미지정"}>{s.name||"이름 미지정"}</td>
              <td title={s.active?"활성":"비활성"}><span className={s.active?styles.good:styles.neutral}>{s.active?"활성":"비활성"}</span></td>
              <td title={linkLabel[s.linkStatus]}><span className={s.linkStatus==="linked"?styles.good:styles.caution}>{linkLabel[s.linkStatus]}</span></td>
              <td title={s.scoreSaved===null?"확인 불가":s.scoreSaved?"저장":"미저장"}>{s.scoreSaved===null?"확인 불가":s.scoreSaved?"저장":"미저장"}</td>
              <td title={s.strategyCount===null?"확인 불가":`${s.strategyCount}건`}>{s.strategyCount===null?"확인 불가":`${s.strategyCount}건`}</td>
              <td title={dateLabel(s.lastSaved)}>{dateLabel(s.lastSaved)}</td>
            </tr>)}
            {!visible.length&&<tr><td colSpan={8} className={styles.empty}>조건에 해당하는 가입 학생이 없습니다.</td></tr>}
          </tbody></table></div>
          <div className={styles.pagination}><small>{filtered.length?`${filtered.length}명 중 ${(currentPage-1)*10+1}–${Math.min(currentPage*10,filtered.length)}명 표시`:"0명"}</small><div><button type="button" disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}>이전</button><span>{currentPage} / {totalPages}</span><button type="button" disabled={currentPage>=totalPages} onClick={()=>setPage(currentPage+1)}>다음</button></div></div>
          <p className={styles.note}>수시콕 연결은 학생 이메일·학교코드·학년·활성 상태가 일치한 경우입니다. 수시콕에는 반 필드가 없어 반 배정은 유니콕 기준이며, 반까지 일치한 것으로 간주하지 않습니다. 성적 저장은 학생부 교과 또는 모의고사 성적 행 존재 여부, 입시전략 건수는 저장 모집단위 수, 최근 전략 저장은 해당 항목의 최근 수정 시각입니다.</p>
        </>}
        {tab==="teachers"&&<div className={styles.teacherSection}><h2>선생님 배정 조회</h2><p className={styles.note}>유니콕에 저장된 선생님·담당 반 배정 정보입니다. 이 화면에서는 정보를 변경할 수 없습니다.</p>
          <div className={`${styles.tableWrap} ${styles.teacherTableWrap}`}><table className={styles.teacherTable}><colgroup><col style={{width:"15%"}} /><col style={{width:"15%"}} /><col style={{width:"70%"}} /></colgroup><thead><tr><th>이름</th><th>계정 상태</th><th>담당 학년·반 · 배정 구분</th></tr></thead><tbody>{filteredTeachers.map(t=><tr key={t.id}><td className={styles.name} title={t.name||"이름 미지정"}>{t.name||"이름 미지정"}</td><td><span className={t.active?styles.good:styles.neutral}>{t.active?"활성":"비활성"}</span></td><td>{teacherLabel(t)}</td></tr>)}{!filteredTeachers.length&&<tr><td colSpan={3} className={styles.empty}>{data.teacherError?"선생님 정보를 확인할 수 없습니다.":"조건에 해당하는 선생님이 없습니다."}</td></tr>}</tbody></table></div></div>}
        </div>
      </section>
      <footer className={styles.footer}>학교·학생·선생님 원본은 유니콕, 성적·저장 모집단위 현황은 수시콕 기준입니다. 조회되지 않은 정보를 0건이나 미저장으로 간주하지 않습니다.</footer>
    </main>
  </div>;
}
