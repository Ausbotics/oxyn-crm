import { PaymentError } from "../gateway";

/**
 * A thin client for the Dodo Payments REST API (plain fetch, no SDK).
 * Test keys (dodo_test_...) go to test.dodopayments.com and live keys (dodo_live_...) to live.dodopayments.com.
 * Amounts are whole numbers of the smallest unit (paise, cents) both ways.
 */
export type Json = Record<string, unknown>;

export class DodoClient {
  private readonly base: string;

  constructor(private readonly apiKey: string, opts: { baseUrl?: string } = {}) {
    this.base = opts.baseUrl ?? (apiKey.startsWith("dodo_test_") ? "https://test.dodopayments.com" : "https://live.dodopayments.com");
  }

  async request(method: "GET" | "POST" | "PATCH", path: string, body?: Json): Promise<Json> {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 20_000);
    try {
      const res = await fetch(`${this.base}${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
        redirect: "error",
        signal: ctl.signal,
      });
      if (res.status === 204) return {};
      const data = (await res.json().catch(() => ({}))) as Json;
      if (res.ok) return data;
      const message = typeof data.message === "string" ? data.message.slice(0, 200) : `Dodo Payments answered ${res.status}`;
      if (res.status === 404) throw new PaymentError("not_found", message);
      if (res.status === 422 || res.status === 400) throw new PaymentError("declined", message);
      throw new PaymentError("provider_error", message);
    } catch (err) {
      if (err instanceof PaymentError) throw err;
      throw new PaymentError("provider_error", err instanceof Error && err.name === "AbortError" ? "Dodo Payments took too long to answer" : "Couldn't reach Dodo Payments");
    } finally {
      clearTimeout(timer);
    }
  }
}

/* Small readers for JSON we don't control: they never throw, they just give an empty value. */
export const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
export const text = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
export const int = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);
export const when = (v: unknown): Date | null => {
  const d = typeof v === "string" ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};
/** Only string values, as our metadata type wants. */
export const stringMap = (v: unknown): Record<string, string> =>
  Object.fromEntries(Object.entries(obj(v)).flatMap(([k, x]) => (typeof x === "string" ? [[k, x]] : typeof x === "number" || typeof x === "boolean" ? [[k, String(x)]] : [])));
