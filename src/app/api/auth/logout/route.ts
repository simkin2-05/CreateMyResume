import { NextRequest, NextResponse } from "next/server";
import { AuditLogRepository } from "@/lib/repositories/audit-log.repository";
import { UserRepository } from "@/lib/repositories/user.repository";
import { clearAuthSessionCookie, getAuthenticatedSession } from "@/lib/session";
import { AUTH_SESSION_COOKIE } from "@/lib/constants";

export const runtime = "nodejs";

const auditLogRepository = new AuditLogRepository();
const userRepository = new UserRepository();

export async function POST(request: NextRequest) {
  const authSession = await getAuthenticatedSession(request);
  const sessionId = request.cookies.get(AUTH_SESSION_COOKIE)?.value;

  if (sessionId) {
    await userRepository.deleteSession(sessionId);
  }

  if (authSession) {
    await auditLogRepository.appendAuditEvent(
      authSession.user.userId,
      "user-signed-out",
      {
        authProvider: authSession.user.authProvider
      }
    );
  }

  return clearAuthSessionCookie(NextResponse.json({ ok: true }));
}
