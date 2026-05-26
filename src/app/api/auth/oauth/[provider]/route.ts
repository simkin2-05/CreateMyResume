import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/app-error";
import { OAUTH_STATE_COOKIE } from "@/lib/constants";
import { OAuthService } from "@/lib/services/oauth.service";

export const runtime = "nodejs";

const oauthService = new OAuthService();

export async function GET(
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

    const state = randomBytes(24).toString("base64url");
    const redirectUri = new URL(
      `/api/auth/oauth/${provider}/callback`,
      request.nextUrl.origin
    ).toString();
    const authorizationUrl = oauthService.buildAuthorizationUrl(
      provider,
      redirectUri,
      state
    );
    const response = NextResponse.redirect(authorizationUrl);

    response.cookies.set(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 10
    });

    return response;
  } catch (error) {
    const errorResponse = toErrorResponse(error);
    return NextResponse.json(errorResponse.body, {
      status: errorResponse.statusCode
    });
  }
}

function isSupportedProvider(
  provider: string
): provider is "google" | "apple" | "linkedin" | "facebook" {
  return ["google", "apple", "linkedin", "facebook"].includes(provider);
}
