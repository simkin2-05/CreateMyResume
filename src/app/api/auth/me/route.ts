import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authSession = await getAuthenticatedSession(request);

  if (!authSession) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  return NextResponse.json({ user: authSession.user });
}
