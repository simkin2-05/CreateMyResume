import { NextRequest, NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/app-error";
import { OAUTH_STATE_COOKIE } from "@/lib/constants";
import { AuditLogRepository } from "@/lib/repositories/audit-log.repository";
import { UserRepository } from "@/lib/repositories/user.repository";
import { OAuthService } from "@/lib/services/oauth.service";
import { attachAuthSessionCookie } from "@/lib/session";

export const runtime = "nodejs";

const auditLogRepository = new AuditLogRepository();
const oauthService = new OAuthService();
const userRepository = new UserRepository();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  return handleOAuthCallback(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  return handleOAuthCallback(request, context);
}

async function handleOAuthCallback(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await context.params;

    if (!isSupportedProvider(provider)) {
      throw new AppError(
        "unsupported-oauth-provider",
        "That sign-in provider is not supported.",
        404
      );
    }

    const callbackParams = await readCallbackParams(request);
    const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

    if (!callbackParams.state || callbackParams.state !== expectedState) {
      throw new AppError(
        "oauth-state-invalid",
        "We could not validate that sign-in request. Please try again.",
        400
      );
    }

    if (!callbackParams.code) {
      throw new AppError(
        "oauth-code-missing",
        "The sign-in provider did not return an authorization code. Please try again.",
        400
      );
    }

    const redirectUri = new URL(
      `/api/auth/oauth/${provider}/callback`,
      request.nextUrl.origin
    ).toString();
    const profile = await oauthService.exchangeCodeForProfile(
      provider,
      callbackParams.code,
      redirectUri
    );
    const user = await userRepository.upsertOAuthUser({
      email: profile.email,
      displayName: profile.displayName,
      authProvider: provider,
      oauthProviderAccountId: profile.providerAccountId
    });
    const session = await userRepository.createSession(user.userId);
    await auditLogRepository.appendAuditEvent(user.userId, "user-signed-in", {
      authProvider: provider
    });

    const response = attachAuthSessionCookie(
      NextResponse.redirect(new URL("/", request.nextUrl.origin)),
      session
    );
    response.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0
    });

    return response;
  } catch (error) {
    const errorResponse = toErrorResponse(error);
    return NextResponse.json(errorResponse.body, {
      status: errorResponse.statusCode
    });
  }
}

async function readCallbackParams(request: NextRequest) {
  if (request.method === "POST") {
    const formData = await request.formData();
    return {
      code: String(formData.get("code") ?? ""),
      state: String(formData.get("state") ?? "")
    };
  }

  return {
    code: request.nextUrl.searchParams.get("code") ?? "",
    state: request.nextUrl.searchParams.get("state") ?? ""
  };
}

function isSupportedProvider(
  provider: string
): provider is "google" | "apple" | "linkedin" | "facebook" {
  return ["google", "apple", "linkedin", "facebook"].includes(provider);
}
