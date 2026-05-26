import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AppError, toErrorResponse } from "@/lib/app-error";
import { AuditLogRepository } from "@/lib/repositories/audit-log.repository";
import { UserRepository } from "@/lib/repositories/user.repository";
import { EmailDeliveryService } from "@/lib/services/email-delivery.service";
import { PasswordService } from "@/lib/services/password.service";

export const runtime = "nodejs";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

const auditLogRepository = new AuditLogRepository();
const emailDeliveryService = new EmailDeliveryService();
const passwordService = new PasswordService();
const userRepository = new UserRepository();

export async function POST(request: NextRequest) {
  try {
    const requestBody = registerSchema.parse(await request.json());
    const existingUser = await userRepository.findUserByEmail(requestBody.email);

    if (existingUser?.isEmailVerified) {
      throw new AppError(
        "account-already-exists",
        "An active account already exists for this email address. Please sign in instead.",
        409
      );
    }

    const passwordCredentials = await passwordService.hashPassword(
      requestBody.password
    );
    const user =
      existingUser ??
      (await userRepository.createEmailUser({
        email: requestBody.email,
        ...passwordCredentials
      }));
    const verificationToken = await userRepository.createVerificationToken(
      user.userId
    );
    const verificationUrl = new URL("/api/auth/verify", request.nextUrl.origin);
    verificationUrl.searchParams.set("token", verificationToken);

    await emailDeliveryService.sendVerificationEmail({
      email: user.email,
      verificationUrl: verificationUrl.toString()
    });
    await auditLogRepository.appendAuditEvent(user.userId, "account-registered", {
      operation: "account-registration-started",
      email: user.email
    });

    return NextResponse.json({
      message:
        "Account created. Please check your email for a verification link before signing in."
    });
  } catch (error) {
    const mappedError =
      error instanceof z.ZodError
        ? new AppError(
            "invalid-registration-request",
            "Please enter a valid email address and a password of at least 8 characters.",
            400
          )
        : error;
    const errorResponse = toErrorResponse(mappedError);

    return NextResponse.json(errorResponse.body, {
      status: errorResponse.statusCode
    });
  }
}
