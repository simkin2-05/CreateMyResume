import { NextRequest, NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/app-error";
import { AuditLogRepository } from "@/lib/repositories/audit-log.repository";
import { UserRepository } from "@/lib/repositories/user.repository";
import { attachAuthSessionCookie } from "@/lib/session";

export const runtime = "nodejs";

const auditLogRepository = new AuditLogRepository();
const userRepository = new UserRepository();

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token");

    if (!token) {
      throw new AppError(
        "verification-token-required",
        "This verification link is missing a token. Please request a new verification email.",
        400
      );
    }

    const verifiedUser = await userRepository.verifyEmailToken(token);

    if (!verifiedUser) {
      throw new AppError(
        "verification-token-invalid",
        "This verification link is invalid or has expired. Please request a new verification email.",
        400
      );
    }

    const session = await userRepository.createSession(verifiedUser.userId);
    await auditLogRepository.appendAuditEvent(
      verifiedUser.userId,
      "account-verified",
      {
        authProvider: verifiedUser.authProvider
      }
    );

    const redirectUrl = new URL("/", request.nextUrl.origin);
    redirectUrl.searchParams.set("verified", "1");

    return attachAuthSessionCookie(NextResponse.redirect(redirectUrl), session);
  } catch (error) {
    const errorResponse = toErrorResponse(error);
    return NextResponse.json(errorResponse.body, {
      status: errorResponse.statusCode
    });
  }
}
