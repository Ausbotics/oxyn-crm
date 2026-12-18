import * as z from "zod";

const read = (name: string): string | undefined =>
  process.env[name]?.trim() || undefined;

/** "Sign in with Google". Both values come from one OAuth client in Google Cloud; set both or neither. */
const googleOAuthSchema = z
  .object({
    GOOGLE_CLIENT_ID: z
      .string()
      .regex(/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/, "must look like 1234-abc.apps.googleusercontent.com")
      .optional(),
    GOOGLE_CLIENT_SECRET: z
      .string()
      .min(16, "is too short to be a Google client secret")
      .max(256, "is too long to be a Google client secret")
      .regex(/^\S+$/, "must not contain spaces")
      .optional(),
  })
  .refine((v) => !v.GOOGLE_CLIENT_ID === !v.GOOGLE_CLIENT_SECRET, {
    message: "set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither",
  })
  .transform((v) =>
    v.GOOGLE_CLIENT_ID && v.GOOGLE_CLIENT_SECRET
      ? { clientId: v.GOOGLE_CLIENT_ID, clientSecret: v.GOOGLE_CLIENT_SECRET }
      : null,
  );

export type GoogleOAuthConfig = NonNullable<z.output<typeof googleOAuthSchema>>;

/** Names the variables and the rule each broke, never their values (a secret must not reach the logs). */
function parseConfig<S extends z.ZodType>(what: string, schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const problems = result.error.issues
    .map((i) => (i.path.length ? `${i.path.join(".")} ${i.message}` : i.message))
    .join("; ");
  throw new Error(`${what} is misconfigured: ${problems}`);
}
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
    if (baseURL)
      parseConfig(
        "BETTER_AUTH_URL / APP_URL",
        z
          .url({ protocol: /^https?$/, error: "must be an http(s) URL" })
          // Session cookies are Secure in production; browsers only keep those over https (and on localhost).
          .refine((u) => !this.isProd || u.startsWith("https://") || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u), {
            message: "must use https in production",
          }),
        baseURL,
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
  /** Null when Google sign-in is not set up; throws when it is set up wrongly. */
  get googleOAuth(): GoogleOAuthConfig | null {
    return parseConfig("Google sign-in", googleOAuthSchema, {
      GOOGLE_CLIENT_ID: read("GOOGLE_CLIENT_ID"),
      GOOGLE_CLIENT_SECRET: read("GOOGLE_CLIENT_SECRET"),
    });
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

  /**
   * Reads every setting that sign-in depends on, so a bad value stops the server at startup (src/instrumentation.ts)
   * instead of failing the first person who tries to sign in.
   */
  assertAuthConfig(): void {
    void this.auth;
    void this.googleOAuth;
  },

  get mcp() {
    return {
      accessToken: read("MCP_ACCESS_TOKEN"),
      userEmail: read("MCP_USER_EMAIL")?.toLowerCase(),
      orgSlug: read("MCP_ORG_SLUG"),
    };
  },
};
