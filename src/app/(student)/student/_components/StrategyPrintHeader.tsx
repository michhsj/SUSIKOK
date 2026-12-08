"use client";

import { useEffect, useState } from "react";

type StudentSessionUser = {
  full_name?: string;
  school_name?: string;
  grade_level?: string;
  class_name?: string;
  student_number?: string;
};

function toStringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function formatToday(): string {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

/**
 * 인쇄물에만 표시되는 학생 식별 블록.
 * 사이트 상단 GNB는 인쇄에서 숨기므로, 누구의 출력물인지 알 수 있도록
 * 이름 / 학교 / 학년·반·번호 / 출력일을 종이 맨 위에 남깁니다.
 */
export default function StrategyPrintHeader() {
  const [user, setUser] = useState<StudentSessionUser | null>(null);
  const [printedAt, setPrintedAt] = useState("");

  useEffect(() => {
    let isMounted = true;

    void fetch("/api/auth/student-session", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { user?: StudentSessionUser } | null) => {
        if (!isMounted) return;
        if (payload?.user && typeof payload.user === "object") {
          setUser(payload.user);
        }
      })
      .catch(() => {
        /* 세션을 못 읽어도 인쇄 자체는 진행되도록 무시합니다. */
      });

    // effect 본문에서 동기 setState를 호출하지 않도록 마이크로태스크에서 반영합니다.
    void Promise.resolve().then(() => {
      if (isMounted) setPrintedAt(formatToday());
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const name = toStringValue(user?.full_name) || "학생";
  const school = toStringValue(user?.school_name);
  const grade = toStringValue(user?.grade_level);
  const className = toStringValue(user?.class_name);
  const studentNumber = toStringValue(user?.student_number);

  const classLabel = className
    ? className.endsWith("반")
      ? className
      : `${className}반`
    : "";
  const numberLabel = studentNumber
    ? studentNumber.endsWith("번")
      ? studentNumber
      : `${studentNumber}번`
    : "";

  const schoolLine = [school, grade, classLabel, numberLabel].filter(Boolean).join(" · ");

  return (
    <div className="mb-5 hidden border-b-2 border-slate-900 pb-3 print:block">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-[20px] font-black tracking-tight text-slate-950">
            나의 입시 전략
          </div>
          <div className="mt-1 text-[13px] font-extrabold text-slate-900">{name}</div>
          <div className="mt-0.5 text-[11.5px] font-semibold text-slate-600">
            {schoolLine || "학교 정보 없음"}
          </div>
        </div>

        <div className="text-right text-[10.5px] font-semibold text-slate-500">
          <div>수시KOK</div>
          <div className="mt-0.5">{printedAt ? `${printedAt} 출력` : ""}</div>
        </div>
      </div>
    </div>
  );
}
