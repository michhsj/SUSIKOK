import { NextRequest } from "next/server";
import { loadTeacherStudentStrategy } from "@/lib/teacher-student-strategy";
import { teacherJson, teacherErrorResponse } from "@/lib/teacher-student-access";
export const runtime = "nodejs";
export async function GET(request:NextRequest){
  try {const q=request.nextUrl.searchParams;const data=await loadTeacherStudentStrategy(q.get("grade"),q.get("class"),q.get("studentId"));return teacherJson({success:true,...data});}
  catch(error){return teacherErrorResponse(error);}
}
