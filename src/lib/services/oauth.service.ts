import type { AuthProvider } from "@/lib/types/auth";

type OAuthProvider = Exclude<AuthProvider, "email">;

type OAuthProfile = {
  email: string;
  displayName?: string;
  providerAccountId: string;
};

type OAuthProviderConfig = {
  authorizationUrl: string;
  tokenUrl: string;
  profileUrl?: string;
  scope: string;
  clientId?: string;
  clientSecret?: string;
};

const PROVIDER_CONFIGS: Record<OAuthProvider, OAuthProviderConfig> = {
  google: {
    authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    profileUrl: "https://www.googleapis.com/oauth2/v3/userinfo",
    scope: "openid email profile",
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET
  },
  apple: {
    authorizationUrl: "https://appleid.apple.com/auth/authorize",
    tokenUrl: "https://appleid.apple.com/auth/token",
    scope: "name email",
    clientId: process.env.APPLE_CLIENT_ID,
    clientSecret: process.env.APPLE_CLIENT_SECRET
  },
  linkedin: {
    authorizationUrl: "https://www.linkedin.com/oauth/v2/authorization",
    tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
    profileUrl: "https://api.linkedin.com/v2/userinfo",
    scope: "openid profile email",
    clientId: process.env.LINKEDIN_CLIENT_ID,
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET
  },
  facebook: {
    authorizationUrl: "https://www.facebook.com/v19.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v19.0/oauth/access_token",
    profileUrl: "https://graph.facebook.com/me?fields=id,name,email",
    scope: "email,public_profile",
    clientId: process.env.FACEBOOK_CLIENT_ID,
    clientSecret: process.env.FACEBOOK_CLIENT_SECRET
  }
};

export class OAuthService {
  buildAuthorizationUrl(provider: OAuthProvider, redirectUri: string, state: string) {
    const config = this.getProviderConfig(provider);
    const authorizationUrl = new URL(config.authorizationUrl);

    authorizationUrl.searchParams.set("client_id", config.clientId);
    authorizationUrl.searchParams.set("redirect_uri", redirectUri);
    authorizationUrl.searchParams.set("response_type", "code");
    authorizationUrl.searchParams.set("scope", config.scope);
    authorizationUrl.searchParams.set("state", state);

    if (provider === "apple") {
      authorizationUrl.searchParams.set("response_mode", "form_post");
    }

    return authorizationUrl.toString();
  }

  async exchangeCodeForProfile(
    provider: OAuthProvider,
    code: string,
    redirectUri: string
  ): Promise<OAuthProfile> {
    const config = this.getProviderConfig(provider);
    const tokenResponse = await fetch(config.tokenUrl, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        accept: "application/json"
      },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri
      })
    });

    if (!tokenResponse.ok) {
      throw new Error(`OAuth token exchange failed for ${provider}.`);
    }

    const tokenJson = (await tokenResponse.json()) as {
      access_token?: string;
      id_token?: string;
    };

    if (provider === "apple" && tokenJson.id_token) {
      return this.parseAppleProfile(tokenJson.id_token);
    }

    if (!config.profileUrl || !tokenJson.access_token) {
      throw new Error(`OAuth profile lookup failed for ${provider}.`);
    }

    const profileResponse = await fetch(config.profileUrl, {
      headers: {
        authorization: `Bearer ${tokenJson.access_token}`,
        accept: "application/json"
      }
    });

    if (!profileResponse.ok) {
      throw new Error(`OAuth profile request failed for ${provider}.`);
    }

    const profileJson = (await profileResponse.json()) as Record<string, unknown>;
    return this.mapProviderProfile(provider, profileJson);
  }

  getSupportedProviders(): OAuthProvider[] {
    return ["google", "apple", "linkedin", "facebook"];
  }

  private getProviderConfig(provider: OAuthProvider) {
    const config = PROVIDER_CONFIGS[provider];

    if (!config.clientId || !config.clientSecret) {
      throw new Error(`OAuth credentials are not configured for ${provider}.`);
    }

    return {
      ...config,
      clientId: config.clientId,
      clientSecret: config.clientSecret
    };
  }

  private mapProviderProfile(
    provider: OAuthProvider,
    profile: Record<string, unknown>
  ): OAuthProfile {
    const email = String(profile.email ?? "");
    const providerAccountId = String(profile.sub ?? profile.id ?? "");
    const displayName = String(profile.name ?? "").trim() || undefined;

    if (!email || !providerAccountId) {
      throw new Error(`OAuth provider ${provider} did not return an email.`);
    }

    return {
      email,
      displayName,
      providerAccountId
    };
  }

  private parseAppleProfile(idToken: string): OAuthProfile {
    const [, payload] = idToken.split(".");

    if (!payload) {
      throw new Error("Apple did not return a valid identity token.");
    }

    const decodedPayload = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as {
      sub?: string;
      email?: string;
    };

    if (!decodedPayload.sub || !decodedPayload.email) {
      throw new Error("Apple did not return an email for this account.");
    }

    return {
      email: decodedPayload.email,
      providerAccountId: decodedPayload.sub
    };
  }
}
