import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { USER_SESSION_COOKIE } from "@/lib/constants";

type SessionResult = {
  userId: string;
  shouldSetCookie: boolean;
};

export function getOrCreateUserSession(request: NextRequest): SessionResult {
  const existingUserId = request.cookies.get(USER_SESSION_COOKIE)?.value;

  if (existingUserId && /^[a-f0-9-]{36}$/i.test(existingUserId)) {
    return {
      userId: existingUserId,
      shouldSetCookie: false
    };
  }

  return {
    userId: randomUUID(),
    shouldSetCookie: true
  };
}

export function attachSessionCookie(
  response: NextResponse,
  session: SessionResult
) {
  if (!session.shouldSetCookie) {
    return response;
  }

  response.cookies.set(USER_SESSION_COOKIE, session.userId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365
  });

  return response;
}
