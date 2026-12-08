"use client";
import Link from "next/link";
import styles from "../teacher-admin.module.css";
export default function PrintActions({backUrl}: {backUrl:string}) {
  return <nav className={styles.toolbar} aria-label="입시전략 인쇄 작업"><Link className={styles.smallButton} href={backUrl}>학생명단으로 돌아가기</Link><button type="button" className={styles.actionButton} onClick={()=>window.print()}>인쇄 · PDF로 저장</button></nav>;
}
