import { NextResponse } from "next/server";
import { getCurrentUserOrRedirect } from "@/lib/auth/getCurrentUser";
import { hasActiveAnalysisMembership } from "@/lib/membership";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUserOrRedirect();
    const isPaidMember = await hasActiveAnalysisMembership(user.id);
    return NextResponse.json({ success: true, isPaidMember });
  } catch {
    return NextResponse.json({ success: false, isPaidMember: false }, { status: 200 });
  }
}
