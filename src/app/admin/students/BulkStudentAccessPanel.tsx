"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getBulkAccessSchools,
  previewBulkStudentAccess,
  applyBulkStudentAccess,
  type BulkSchoolOption,
  type BulkSelection,
  type BulkPreview,
} from "./bulk-access-actions";

export default function BulkStudentAccessPanel({ initialSelection }: { initialSelection: BulkSelection }) {
  const router = useRouter();
  const [schools, setSchools] = useState<BulkSchoolOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadVersion, setLoadVersion] = useState(0);
  const [selection, setSelection] = useState<BulkSelection>(initialSelection);
  const [preview, setPreview] = useState<BulkPreview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    void getBulkAccessSchools().then((result) => {
      if (!active) return;
      if (result.success) {
        setSchools(result.data);
      } else {
        setSchools([]);
        setMessage({ error: true, text: result.message });
      }
    }).catch(() => {
      if (active) setMessage({ error: true, text: "학교 정보를 불러오지 못했습니다. 다시 불러와 주세요." });
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadVersion]);

  const regions = useMemo(() => [...new Set(schools.map((school) => school.sido))]
    .filter(Boolean).sort((a, b) => a.localeCompare(b, "ko")), [schools]);
  const regionSchools = schools.filter((school) => school.sido === selection.sido);
  const selectedSchool = regionSchools.find((school) => school.id === selection.schoolId);
  const ready = Boolean(selection.sido && selectedSchool && selection.grade);

  function change(next: BulkSelection) {
    setSelection(next);
    setPreview(null);
    setConfirmed(false);
    setMessage(null);
    // A changed school/grade starts a fresh list scope on page 1.
    // Clear older name/payment/record filters so they do not hide school students.
    const params = new URLSearchParams();
    if (next.sido) params.set("sido", next.sido);
    if (next.schoolId) {
      params.set("schoolId", next.schoolId);
      if (next.grade && next.grade !== "all") params.set("grade", next.grade);
    }
    const query = params.toString();
    router.replace(query ? "/admin/students?" + query : "/admin/students", { scroll: false });
  }

  async function showPreview() {
    if (!ready || busy) return;
    setBusy(true);
    setMessage(null);
    setPreview(null);
    setConfirmed(false);
    try {
      const result = await previewBulkStudentAccess(selection);
      if (result.success) setPreview(result.data);
      else setMessage({ error: true, text: result.message });
    } catch {
      setMessage({ error: true, text: "대상 인원 조회에 실패했습니다. 다시 확인해 주세요." });
    } finally { setBusy(false); }
  }

  async function apply() {
    if (!preview || !confirmed || busy || preview.eligible === 0) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await applyBulkStudentAccess({
        selection: preview.selection,
        expectedStudentIds: preview.studentIds,
        expectedEligibleIds: preview.eligibleIds,
        confirmed,
      });
      if (!result.success) {
        setMessage({ error: true, text: result.message });
      } else {
        const expiry = new Date(result.data.expiresAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
        setMessage({ error: false, text: `${result.data.created}명에게 30일 권한을 적용했습니다. 기존 이용권 ${result.data.skipped}명은 변경하지 않았습니다. 만료: ${expiry} (한국시간)` });
        router.refresh();
      }
    } catch {
      setMessage({ error: true, text: "처리 결과를 확인하지 못했습니다. 학생 목록의 이용권 상태와 대상 인원을 다시 확인해 주세요." });
    } finally {
      setPreview(null);
      setConfirmed(false);
      setBusy(false);
    }
  }

  const selectClass = "h-11 w-full min-w-0 rounded-xl border border-violet-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-violet-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";
  return (
    <section aria-labelledby="bulk-access-title" className="mt-8 rounded-3xl border border-violet-200 bg-violet-50/70 p-5 shadow-sm lg:p-6">
      <h2 id="bulk-access-title" className="text-lg font-extrabold text-violet-950">일괄 권한 설정</h2>
      <p className="mt-2 text-xs leading-6 text-slate-600">
        시/도 → 학교 → 학년을 선택하면 지정한 학교·학년의 활성 학생 전체를 대상으로 조회합니다.
        학교·학년을 선택하면 아래 학생 목록에도 자동 반영되며, 1페이지부터 표시합니다. 학교 지정은 필수입니다.
        이후 이름·결제·성적 검색으로 목록을 더 좁혀도 일괄 적용 대상은 선택한 학교·학년의 활성 학생 전체입니다.
        관리자 권한은 적용 시각부터 30일이며, 기존 유효 이용권은 연장하지 않습니다. 실제 결제 기록은 변경하지 않습니다.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <label className="min-w-0 text-xs font-bold text-slate-600">
          <span className="mb-2 block">시/도</span>
          <select className={selectClass} value={selection.sido} disabled={loading || busy}
            onChange={(event) => change({ sido: event.target.value, schoolId: "", grade: "" })}>
            <option value="">{loading ? "불러오는 중…" : "시/도 선택"}</option>
            {regions.map((region) => <option key={region} value={region}>{region}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-bold text-slate-600">
          <span className="mb-2 block">학교</span>
          <select className={selectClass} value={selection.schoolId} disabled={loading || busy || !selection.sido}
            onChange={(event) => change({ ...selection, schoolId: event.target.value, grade: event.target.value ? "all" : "" })}>
            <option value="">{selection.sido ? "학교 선택" : "시/도를 먼저 선택"}</option>
            {regionSchools.map((school) => <option key={school.id} value={school.id}>{school.schoolName} ({school.schoolCode})</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-bold text-slate-600">
          <span className="mb-2 block">학년</span>
          <select className={selectClass} value={selection.grade} disabled={loading || busy || !selectedSchool}
            onChange={(event) => change({ ...selection, grade: event.target.value })}>
            <option value="">{selectedSchool ? "학년 선택" : "학교를 먼저 선택"}</option>
            {selectedSchool ? <option value="all">전체 학년</option> : null}
            {selectedSchool?.grades.map((grade) => <option key={grade} value={String(grade)}>{grade}학년</option>)}
          </select>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => void showPreview()} disabled={!ready || loading || busy}
          className="inline-flex h-10 items-center justify-center rounded-xl bg-violet-700 px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? "처리 중…" : "대상 인원 확인"}
        </button>
        <button type="button" disabled={loading || busy}
          onClick={() => { setLoading(true); change({ sido: "", schoolId: "", grade: "" }); setLoadVersion((value) => value + 1); }}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-violet-200 bg-white px-4 text-sm font-bold text-violet-800 disabled:opacity-40">
          초기화 / 학교 다시 불러오기
        </button>
      </div>
      {preview ? (
        <div className="mt-4 rounded-2xl border border-violet-200 bg-white p-4">
          <p className="text-sm font-bold text-violet-950">{selection.sido} · {preview.schoolLabel} · {preview.gradeLabel}</p>
          <p className="mt-2 text-sm text-slate-700">대상 {preview.total}명 · 신규 적용 {preview.eligible}명 · 기존 이용권 유지 {preview.skipped}명</p>
          <label className="mt-3 flex items-start gap-2 text-sm leading-6 text-slate-700">
            <input type="checkbox" checked={confirmed} disabled={busy || preview.eligible === 0}
              onChange={(event) => setConfirmed(event.target.checked)} className="mt-1 h-4 w-4 shrink-0" />
            <span>위 대상 중 신규 적용 학생 {preview.eligible}명에게 30일 권한을 지급하는 것을 확인했습니다.</span>
          </label>
          <button type="button" disabled={busy || !confirmed || preview.eligible === 0} onClick={() => void apply()}
            className="mt-3 inline-flex h-11 items-center justify-center rounded-xl bg-violet-700 px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
            30일 권한 일괄 적용
          </button>
        </div>
      ) : null}
      {message ? <p role={message.error ? "alert" : "status"} className={`mt-4 rounded-xl border px-4 py-3 text-sm leading-6 ${message.error ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{message.text}</p> : null}
    </section>
  );
}
