export type AuthProvider =
  | "email"
  | "google"
  | "apple"
  | "linkedin"
  | "facebook";

export type UserAccount = {
  userId: string;
  email: string;
  displayName?: string;
  authProvider: AuthProvider;
  isEmailVerified: boolean;
  createdAt: string;
};

export type StoredUserAccount = UserAccount & {
  passwordHash?: string;
  passwordSalt?: string;
  oauthProviderAccountId?: string;
};

export type UserSession = {
  sessionId: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
};

export type EmailVerificationToken = {
  tokenHash: string;
  userId: string;
  expiresAt: string;
};
