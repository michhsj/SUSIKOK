import type { SavedStrategy, TeacherStrategyData } from "@/lib/teacher-student-strategy";
import styles from "../teacher-admin.module.css";

type Row = Record<string, unknown>;
const record = (v: unknown): v is Row => v !== null && typeof v === "object" && !Array.isArray(v);
const records = (value: unknown): Row[] => Array.isArray(value) ? value.filter(record) : [];
const display = (v: unknown): string => typeof v === "string" || typeof v === "number" ? String(v) : typeof v === "boolean" ? (v ? "예" : "아니오") : v === null || v === undefined ? "—" : record(v) ? display(v.display ?? v.value ?? v.description ?? v.raw ?? JSON.stringify(v)) : Array.isArray(v) ? v.map(display).join(" · ") : "—";
function dateLabel(iso: string): string { const date = new Date(iso); return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date) : "확인 필요"; }
const rowLabels: Record<string, string> = { year: "학년도", recruitmentCount: "모집인원(명)", applicantCount: "지원인원(명)", competitionRate: "경쟁률", additionalPassCount: "충원", minSatisfiedRate: "최저충족률", minSatisfiedCount: "최저충족인원", actualCompetitionRate: "실질경쟁률", score50: "성적50%(등급)", score70: "성적70%(등급)", converted50: "환산50%", converted70: "환산70%" };
function YearTable({value}: {value: unknown}) {
  const source = record(value) ? value : null;
  const rows = source && Array.isArray(source.rows) ? source.rows.filter(record) : [];
  if (!rows.length) return <p className={styles.muted}>저장 스냅샷에 연도별 입결 표가 없습니다.</p>;
  const keys = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const ordered = [...Object.keys(rowLabels).filter(key => keys.includes(key)), ...keys.filter(key => !(key in rowLabels))];
  return <div className={styles.tableWrap}><table className={styles.yearTable}><thead><tr>{ordered.map(key => <th key={key}>{rowLabels[key] || key}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{ordered.map(key => <td key={key}>{display(row[key])}</td>)}</tr>)}</tbody></table></div>;
}
function SavedChart({value}: {value: unknown}) {
  if (!record(value) || value.locked === true) return null;
  const labels = Array.isArray(value.labels) ? value.labels.map(display) : [];
  const series = Array.isArray(value.series) ? value.series.filter(record).map(row => ({ name: display(row.name), data: Array.isArray(row.data) ? row.data.map(v => typeof v === "number" && Number.isFinite(v) ? v : null) : [] })) : [];
  const numbers = series.flatMap(row => row.data.filter((n): n is number => n !== null));
  if (!labels.length || !numbers.length) return null;
  const min = Math.min(...numbers), max = Math.max(...numbers), span = max - min || 1;
  const colors = ["#2563eb", "#7c3aed", "#059669", "#d97706"];
  return <section className={styles.chart}><h4>{display(value.title)}</h4><svg viewBox="0 0 460 190" role="img" aria-label={`${display(value.title)} 저장 그래프`}>
    <path d="M45 18 V150 H440" fill="none" stroke="#cbd5e1" />
    <text x="4" y="24" fontSize="11" fill="#64748b">{max.toFixed(2)}</text><text x="4" y="150" fontSize="11" fill="#64748b">{min.toFixed(2)}</text>
    {series.map((row, si) => {const points = row.data.slice(0, labels.length).map((n, i) => n === null ? null : { x: 55 + i * 370 / Math.max(1, labels.length - 1), y: 140 - (n - min) * 110 / span, value: n });const groups: string[][] = [[]];for(const point of points){if(point) groups[groups.length-1].push(`${point.x},${point.y}`);else groups.push([]);}return <g key={si}>{groups.filter(g=>g.length).map((g,i)=><polyline key={i} points={g.join(" ")} fill="none" stroke={colors[si%colors.length]} strokeWidth="2.5" />)}{points.map((p, i) => p ? <circle key={i} cx={p.x} cy={p.y} r="3" fill={colors[si%colors.length]}><title>{`${row.name} · ${labels[i]}: ${p.value}`}</title></circle> : null)}</g>;})}
    {labels.map((label, i) => <text key={i} x={55+i*370/Math.max(1,labels.length-1)} y="174" textAnchor="middle" fontSize="11" fill="#64748b">{label}</text>)}
  </svg><div className={styles.legend}>{series.map((row, i) => <span key={i} style={{color:colors[i%colors.length]}}>{row.name}</span>)}</div></section>;
}
function Competencies({value}: {value: unknown}) {
  if (!record(value)) return null;
  if (value.locked === true) return <p className={styles.muted}>저장 당시 역량 분석이 잠금 상태입니다.</p>;
  const items = Array.isArray(value.items) ? value.items.filter(record) : [];
  if (!items.length) return null;
  return <section><h4>{display(value.title)}</h4><div className={styles.tableWrap}><table className={styles.yearTable}><thead><tr><th>역량</th><th>대학 반영 비율</th><th>학생 점수</th><th>만점</th><th>학생 비율</th><th>가중 반영</th></tr></thead><tbody>{items.map((item,i)=><tr key={i}><td>{display(item.label)}</td><td>{display(item.universityRatioPercent)}</td><td>{display(item.userScore)}</td><td>{display(item.userMaxScore)}</td><td>{display(item.userPercent)}</td><td>{display(item.weightedPercent)}</td></tr>)}</tbody></table></div></section>;
}
function StrategyCard({item}: {item: SavedStrategy}) {
  const fields = records(item.summaryFields);
  const recruitment = record(item.recruitmentCount) ? item.recruitmentCount : null;
  const charts = record(item.charts) ? item.charts : null;
  const premium = record(item.premium) ? item.premium : null;
  return <article className={styles.strategyCard}>
    <header className={styles.strategyCardHead}><div><div className={styles.badges}><span className={styles.badge}>우선순위 {item.priority+1}</span><span className={styles.badge}>저장됨 · 조회 전용</span></div><h3>{item.identity.universityName || "대학명 미저장"}</h3><p>{[item.identity.admissionType,item.identity.admissionName,item.identity.recruitmentUnit].filter(Boolean).join(" · ") || "모집단위 정보 미저장"}</p><small>{[item.identity.region,item.identity.track,item.identity.collegeName].filter(Boolean).join(" · ")} · 저장 {dateLabel(item.savedAt)}</small></div>{recruitment && <strong className={styles.recruitment}>{display(recruitment.label)}<br/>{display(recruitment.display ?? recruitment.raw)}</strong>}</header>
    <div className={styles.strategyCardBody}>
      {!!fields.length && <dl className={styles.summaryGrid}>{fields.map((field,i)=><div key={i}><dt>{display(field.label)}</dt><dd>{display(field.value)}</dd></div>)}</dl>}
      <YearTable value={item.yearTable} />
      {charts && <><div className={styles.chartGrid}><SavedChart value={charts.competitionRate}/><SavedChart value={charts.scoreTrend}/></div><Competencies value={charts.comprehensiveCompetency}/></>}
      {premium?.locked === true ? <p className={styles.muted}>상세 정보는 저장 당시 잠금 상태입니다.</p> : premium && Array.isArray(premium.items) && <dl className={styles.summaryGrid}>{records(premium.items).map((field,i)=><div key={i}><dt>{display(field.label)}</dt><dd>{field.locked === true ? "잠금" : display(field.description)}</dd></div>)}</dl>}
      {!fields.length && !recruitment && !charts && item.yearTable === null && <p className={styles.muted}>해당 항목에 저장된 상세 스냅샷이 없습니다. 현재 입결 자료나 예시 값으로 대체하지 않습니다.</p>}
    </div>
  </article>;
}
export default function SavedStrategyDocument({data}: {data: TeacherStrategyData}) {
  return <div className={styles.document}>
    <header className={styles.studentHeading}><h1>{data.student.name} 학생의 저장 입시전략</h1><p>{data.student.schoolName} · {data.student.grade === "13" ? "N수생" : `${data.student.grade}학년`} {data.student.className} · 번호 {data.student.number || "미지정"}</p><strong>저장 모집단위 {data.items.length}건</strong><small>학생이 저장한 우선순위·입결·분석 스냅샷입니다. 선생님은 조회·인쇄만 할 수 있습니다.</small></header>
    {data.items.length ? data.items.map((item,i)=><StrategyCard key={i} item={item}/>) : <section className={styles.empty}>이 학생이 수시콕에 저장한 전략이 없습니다.</section>}
  </div>;
}
