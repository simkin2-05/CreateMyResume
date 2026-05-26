import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/app-error";
import { AuditLogRepository } from "@/lib/repositories/audit-log.repository";
import { UserRepository } from "@/lib/repositories/user.repository";
import { PasswordService } from "@/lib/services/password.service";
import { attachAuthSessionCookie } from "@/lib/session";

export const runtime = "nodejs";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const auditLogRepository = new AuditLogRepository();
const passwordService = new PasswordService();
const userRepository = new UserRepository();

export async function POST(request: NextRequest) {
  try {
    const requestBody = loginSchema.parse(await request.json());
    const user = await userRepository.findUserByEmail(requestBody.email);

    if (!user || !user.passwordHash || !user.passwordSalt) {
      throw new AppError(
        "invalid-login",
        "The email address or password you entered is incorrect.",
        401
      );
    }

    if (!user.isEmailVerified) {
      throw new AppError(
        "email-not-verified",
        "Please verify your email address before signing in.",
        403
      );
    }

    const isValidPassword = await passwordService.verifyPassword(
      requestBody.password,
      user.passwordHash,
      user.passwordSalt
    );

    if (!isValidPassword) {
      throw new AppError(
        "invalid-login",
        "The email address or password you entered is incorrect.",
        401
      );
    }

    const session = await userRepository.createSession(user.userId);
    await auditLogRepository.appendAuditEvent(user.userId, "user-signed-in", {
      authProvider: user.authProvider
    });

    return attachAuthSessionCookie(
      NextResponse.json({ user: userRepository.toPublicUser(user) }),
      session
    );
  } catch (error) {
    const mappedError =
      error instanceof z.ZodError
        ? new AppError(
            "invalid-login-request",
            "Please enter your email address and password.",
            400
          )
        : error;
    const errorResponse = toErrorResponse(mappedError);

    return NextResponse.json(errorResponse.body, {
      status: errorResponse.statusCode
    });
  }
}
