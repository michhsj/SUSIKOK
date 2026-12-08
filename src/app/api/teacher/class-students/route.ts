import { NextRequest } from "next/server";
import { getClassStudentList, teacherJson, teacherErrorResponse } from "@/lib/teacher-student-access";
export const runtime = "nodejs";
export async function GET(request:NextRequest){
  try {const q=request.nextUrl.searchParams;const data=await getClassStudentList(q.get("grade"),q.get("class"));return teacherJson({success:true,...data});}
  catch(error){return teacherErrorResponse(error);}
}
