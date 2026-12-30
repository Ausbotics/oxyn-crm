const read = (name: string): string | undefined =>
  process.env[name]?.trim() || undefined;
const noSlash = (v: string | undefined) => v?.replace(/\/+$/, "") || undefined;

const DEV_AUTH_SECRET = "dev-only-secret-change-me-dev-only-secret";

export const env = {
  get isProd() {
    return process.env.NODE_ENV === "production";
  },

  get databaseUrl(): string {
    const url = read("DATABASE_URL");
    if (!url) throw new Error("DATABASE_URL is not configured");
    return url;
  },
  get repositoryDriver() {
    return read("REPOSITORY_DRIVER") ?? "drizzle";
  },

  get auth(): {
    secret: string;
    baseURL: string | undefined;
    trustedOrigins: string[];
  } {
    const secret = read("BETTER_AUTH_SECRET");
    // Never empty: the MCP OAuth plugins parse it on every auth request, and new URL("") breaks all of them.
    const baseURL = noSlash(
      read("BETTER_AUTH_URL") || read("APP_URL") || (this.isProd ? undefined : "http://localhost:3000"),
    );
    if (this.isProd) {
      if (!secret)
        throw new Error("BETTER_AUTH_SECRET is required in production");
      if (secret === DEV_AUTH_SECRET)
        throw new Error(
          "BETTER_AUTH_SECRET is still the development placeholder",
        );
      if (!baseURL)
        throw new Error("BETTER_AUTH_URL or APP_URL is required in production");
    }
    const trustedOrigins = [
      read("APP_URL"),
      read("BETTER_AUTH_URL"),
      this.isProd ? undefined : "http://localhost:3000",
    ].filter((o): o is string => Boolean(o));
    return { secret: secret || DEV_AUTH_SECRET, baseURL, trustedOrigins };
  },
  get authSecret() {
    return read("BETTER_AUTH_SECRET");
  },
  get superAdmin() {
    return {
      email: read("SUPERADMIN_EMAIL")?.toLowerCase(),
      password: process.env.SUPERADMIN_PASSWORD,
      name: read("SUPERADMIN_NAME"),
    };
  },

  get appUrl() {
    return noSlash(read("APP_URL"));
  },
  get vercelProductionUrl() {
    return noSlash(read("VERCEL_PROJECT_PRODUCTION_URL"));
  },
  get trackBaseUrl() {
    return noSlash(read("TRACK_BASE_URL"));
  },

  get slackWebhookUrl() {
    return read("SLACK_WEBHOOK_URL");
  },
  /** The Slack app behind "Add to Slack". Both are needed; without them the team page offers only a pasted link. */
  get slackOAuth(): { clientId: string; clientSecret: string } | null {
    const clientId = read("SLACK_CLIENT_ID");
    const clientSecret = read("SLACK_CLIENT_SECRET");
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  },
  get slackEncryptionKey(): Buffer {
    const value = read("SLACK_ENCRYPTION_KEY");
    if (!value)
      throw new Error(
        "SLACK_ENCRYPTION_KEY is not set (make one with: openssl rand -base64 32)",
      );
    const key = Buffer.from(value, "base64");
    if (key.length !== 32)
      throw new Error(
        "SLACK_ENCRYPTION_KEY must be 32 bytes, base64 encoded (openssl rand -base64 32)",
      );
    return key;
  },

  /** Resend, for todo reminder emails. Both are needed; without them no email is sent. */
  get email(): { apiKey: string; from: string } | null {
    const apiKey = read("RESEND_API_KEY");
    const from = read("EMAIL_FROM");
    return apiKey && from ? { apiKey, from } : null;
  },

  get cronSecret() {
    return process.env.CRON_SECRET || undefined;
  },

  get dodo() {
    return {
      apiKey: read("DODO_API_KEY"),
      productId: read("DODO_PRODUCT_ID"),
      returnUrl: read("DODO_RETURN_URL"),
      webhookSecret: read("DODO_WEBHOOK_SECRET"),
    };
  },

  /**
   * The tutorial site's access-link API. URL and secret are both needed; without them the lead page hides its access
   * links. orgIds lists the organizations (by id, comma separated) that get them; empty means none do.
   */
  get tutorialLinks(): { siteUrl: string | undefined; secret: string | undefined; orgIds: string[] } {
    return {
      siteUrl: noSlash(read("TUTORIAL_SITE_URL")),
      secret: read("TUTORIAL_LINKS_SECRET"),
      orgIds: (read("TUTORIAL_LINKS_ORG_IDS") ?? "").split(",").map((v) => v.trim()).filter(Boolean),
    };
  },

  get mcp() {
    return {
      accessToken: read("MCP_ACCESS_TOKEN"),
      userEmail: read("MCP_USER_EMAIL")?.toLowerCase(),
      orgSlug: read("MCP_ORG_SLUG"),
    };
  },
};
