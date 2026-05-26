import { randomBytes, randomUUID, createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  EMAIL_VERIFICATION_DURATION_SECONDS,
  SESSION_DURATION_SECONDS
} from "@/lib/constants";
import { getRuntimeDataPath } from "@/lib/infrastructure/storage-paths";
import type {
  AuthProvider,
  EmailVerificationToken,
  StoredUserAccount,
  UserAccount,
  UserSession
} from "@/lib/types/auth";

type AuthStore = {
  users: StoredUserAccount[];
  sessions: UserSession[];
  verificationTokens: EmailVerificationToken[];
};

type CreateEmailUserInput = {
  email: string;
  passwordHash: string;
  passwordSalt: string;
};

type UpsertOAuthUserInput = {
  email: string;
  displayName?: string;
  authProvider: Exclude<AuthProvider, "email">;
  oauthProviderAccountId: string;
};

export class UserRepository {
  async createEmailUser(input: CreateEmailUserInput) {
    const normalizedEmail = normalizeEmail(input.email);
    const store = await this.readStore();
    const existingUser = store.users.find(
      (user) => user.email === normalizedEmail
    );

    if (existingUser) {
      return existingUser;
    }

    const now = new Date().toISOString();
    const user: StoredUserAccount = {
      userId: randomUUID(),
      email: normalizedEmail,
      authProvider: "email",
      isEmailVerified: false,
      createdAt: now,
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt
    };

    await this.writeStore({
      ...store,
      users: [...store.users, user]
    });

    return user;
  }

  async findUserByEmail(email: string) {
    const normalizedEmail = normalizeEmail(email);
    const store = await this.readStore();
    return store.users.find((user) => user.email === normalizedEmail) ?? null;
  }

  async findUserBySessionId(sessionId: string) {
    const store = await this.readStore();
    const now = Date.now();
    const session = store.sessions.find(
      (storedSession) =>
        storedSession.sessionId === sessionId &&
        Date.parse(storedSession.expiresAt) > now
    );

    if (!session) {
      return null;
    }

    return (
      store.users.find((storedUser) => storedUser.userId === session.userId) ??
      null
    );
  }

  async createSession(userId: string) {
    const store = await this.readStore();
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + SESSION_DURATION_SECONDS * 1000
    ).toISOString();
    const session: UserSession = {
      sessionId: randomUUID(),
      userId,
      createdAt: now.toISOString(),
      expiresAt
    };

    await this.writeStore({
      ...store,
      sessions: [
        ...store.sessions.filter(
          (storedSession) => Date.parse(storedSession.expiresAt) > Date.now()
        ),
        session
      ]
    });

    return session;
  }

  async deleteSession(sessionId: string) {
    const store = await this.readStore();

    await this.writeStore({
      ...store,
      sessions: store.sessions.filter(
        (storedSession) => storedSession.sessionId !== sessionId
      )
    });
  }

  async createVerificationToken(userId: string) {
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(
      Date.now() + EMAIL_VERIFICATION_DURATION_SECONDS * 1000
    ).toISOString();
    const store = await this.readStore();

    await this.writeStore({
      ...store,
      verificationTokens: [
        ...store.verificationTokens.filter((token) => token.userId !== userId),
        {
          tokenHash,
          userId,
          expiresAt
        }
      ]
    });

    return rawToken;
  }

  async verifyEmailToken(rawToken: string): Promise<StoredUserAccount | null> {
    const tokenHash = hashToken(rawToken);
    const store = await this.readStore();
    const verificationToken = store.verificationTokens.find(
      (token) =>
        token.tokenHash === tokenHash && Date.parse(token.expiresAt) > Date.now()
    );

    if (!verificationToken) {
      return null;
    }

    const userToVerify = store.users.find(
      (user) => user.userId === verificationToken.userId
    );

    if (!userToVerify) {
      return null;
    }

    const verifiedUser: StoredUserAccount = {
      ...userToVerify,
      isEmailVerified: true
    };
    const users = store.users.map((user) =>
      user.userId === verifiedUser.userId ? verifiedUser : user
    );

    await this.writeStore({
      ...store,
      users,
      verificationTokens: store.verificationTokens.filter(
        (token) => token.tokenHash !== tokenHash
      )
    });

    return verifiedUser;
  }

  async upsertOAuthUser(input: UpsertOAuthUserInput) {
    const normalizedEmail = normalizeEmail(input.email);
    const store = await this.readStore();
    const existingUser = store.users.find(
      (user) =>
        user.authProvider === input.authProvider &&
        user.oauthProviderAccountId === input.oauthProviderAccountId
    );

    if (existingUser) {
      return existingUser;
    }

    const existingEmailUser = store.users.find(
      (user) => user.email === normalizedEmail
    );

    if (existingEmailUser) {
      const linkedUser: StoredUserAccount = {
        ...existingEmailUser,
        displayName: input.displayName ?? existingEmailUser.displayName,
        authProvider: input.authProvider,
        isEmailVerified: true,
        oauthProviderAccountId: input.oauthProviderAccountId
      };

      await this.writeStore({
        ...store,
        users: store.users.map((user) =>
          user.userId === linkedUser.userId ? linkedUser : user
        )
      });

      return linkedUser;
    }

    const user: StoredUserAccount = {
      userId: randomUUID(),
      email: normalizedEmail,
      displayName: input.displayName,
      authProvider: input.authProvider,
      isEmailVerified: true,
      createdAt: new Date().toISOString(),
      oauthProviderAccountId: input.oauthProviderAccountId
    };

    await this.writeStore({
      ...store,
      users: [...store.users, user]
    });

    return user;
  }

  toPublicUser(user: StoredUserAccount): UserAccount {
    return {
      userId: user.userId,
      email: user.email,
      displayName: user.displayName,
      authProvider: user.authProvider,
      isEmailVerified: user.isEmailVerified,
      createdAt: user.createdAt
    };
  }

  private async readStore(): Promise<AuthStore> {
    try {
      const fileContents = await readFile(this.storePath, "utf8");
      return JSON.parse(fileContents) as AuthStore;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return {
          users: [],
          sessions: [],
          verificationTokens: []
        };
      }

      throw error;
    }
  }

  private async writeStore(store: AuthStore) {
    await mkdir(path.dirname(this.storePath), { recursive: true });
    await writeFile(this.storePath, JSON.stringify(store, null, 2), "utf8");
  }

  private get storePath() {
    return getRuntimeDataPath("auth", "users.json");
  }
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function hashToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("base64url");
}
