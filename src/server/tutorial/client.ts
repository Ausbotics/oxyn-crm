import "server-only";
import { env } from "@/env";

/** What the tutorial site said went wrong. code is its error code, or "network" / "bad_response" from this side. */
export class TutorialLinkError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "TutorialLinkError";
  }
}

export type TutorialLink = {
  id: string;
  url: string;
  person: string;
  createdAt: Date;
  expiresAt: Date;
};

type Json = Record<string, unknown>;

const LINK_ID = /^[A-Za-z0-9]{10}$/;

const when = (v: unknown): Date | null => {
  if (typeof v !== "string") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Talks to the tutorial site's server-to-server access-link API (POST /api/access/links and /revoke). */
export class TutorialLinksClient {
  private readonly origin: string;

  constructor(
    private readonly siteUrl: string,
    private readonly secret: string,
  ) {
    this.origin = new URL(siteUrl).origin;
  }

  /** Make a link for the person label, running out at `until` (or the tutorial site's 16-hour default when left out). */
  async create(person: string, until?: Date): Promise<TutorialLink> {
    const data = await this.request("/api/access/links", until ? { person, expiresAt: until.toISOString() } : { person });
    const link = (data.link ?? null) as Json | null;
    const id = link?.id;
    const url = link?.url;
    const createdAt = when(link?.createdAt);
    const expiresAt = when(link?.expiresAt);
    if (typeof id !== "string" || !LINK_ID.test(id) || typeof url !== "string" || !createdAt || !expiresAt)
      throw new TutorialLinkError("bad_response", "The tutorial site sent back a link we couldn't read");
    // The link is shown and copied as-is, so it must point at the tutorial site and nowhere else.
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new TutorialLinkError("bad_response", "The tutorial site sent back a link we couldn't read");
    }
    if (parsed.origin !== this.origin)
      throw new TutorialLinkError("bad_response", "The tutorial site sent back a link to a different address");
    return { id, url: parsed.toString(), person: typeof link?.person === "string" ? link.person : person, createdAt, expiresAt };
  }

  /** Revoke a link. Revoking one that is already revoked succeeds; an unknown id throws code "not_found". */
  async revoke(id: string): Promise<{ revokedAt: Date }> {
    const data = await this.request("/api/access/links/revoke", { id });
    return { revokedAt: when(data.revokedAt) ?? new Date() };
  }

  private async request(path: string, body: Json, timeoutMs = 15_000): Promise<Json> {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetch(`${this.siteUrl}${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.secret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        redirect: "error",
        cache: "no-store",
        signal: ctl.signal,
      });
      const data = (await res.json().catch(() => ({}))) as Json;
      if (res.ok) return data;
      const err = (data.error ?? null) as Json | null;
      const code = typeof err?.code === "string" ? err.code : `http_${res.status}`;
      const message =
        typeof err?.message === "string"
          ? err.message.slice(0, 200)
          : `The tutorial site answered ${res.status}`;
      throw new TutorialLinkError(code, message, res.status);
    } catch (err) {
      if (err instanceof TutorialLinkError) throw err;
      throw new TutorialLinkError(
        "network",
        err instanceof Error && err.name === "AbortError"
          ? "The tutorial site took too long to answer"
          : "Couldn't reach the tutorial site",
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

/** The client, or null when TUTORIAL_SITE_URL or TUTORIAL_LINKS_SECRET isn't set (or the URL isn't https). */
export function tutorialLinksFromEnv(): TutorialLinksClient | null {
  const { siteUrl, secret } = env.tutorialLinks;
  if (!siteUrl || !secret) return null;
  try {
    const u = new URL(siteUrl);
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.protocol !== "https:" && !(local && !env.isProd)) return null;
  } catch {
    return null;
  }
  return new TutorialLinksClient(siteUrl, secret);
}
