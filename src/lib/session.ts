import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import {
  AUTH_SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
  USER_SESSION_COOKIE
} from "@/lib/constants";
import { AppError } from "@/lib/app-error";
import { UserRepository } from "@/lib/repositories/user.repository";
import type { UserAccount, UserSession } from "@/lib/types/auth";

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

const userRepository = new UserRepository();

export type AuthenticatedSession = {
  user: UserAccount;
  sessionId: string;
};

export async function getAuthenticatedSession(
  request: NextRequest
): Promise<AuthenticatedSession | null> {
  const sessionId = request.cookies.get(AUTH_SESSION_COOKIE)?.value;

  if (!sessionId) {
    return null;
  }

  const storedUser = await userRepository.findUserBySessionId(sessionId);

  if (!storedUser) {
    return null;
  }

  return {
    user: userRepository.toPublicUser(storedUser),
    sessionId
  };
}

export async function requireAuthenticatedSession(request: NextRequest) {
  const session = await getAuthenticatedSession(request);

  if (!session) {
    throw new AppError(
      "authentication-required",
      "Please sign in before continuing.",
      401
    );
  }

  return session;
}

export function attachAuthSessionCookie(
  response: NextResponse,
  session: UserSession
) {
  response.cookies.set(AUTH_SESSION_COOKIE, session.sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS
  });

  return response;
}

export function clearAuthSessionCookie(response: NextResponse) {
  response.cookies.set(AUTH_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0
  });

  return response;
}
