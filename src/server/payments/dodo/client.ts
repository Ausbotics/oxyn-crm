import { PaymentError } from "../gateway";
import type { Json } from "./utils";

export class DodoClient {
  private readonly base: string;

  constructor(
    private readonly apiKey: string,
    opts: { baseUrl?: string } = {},
  ) {
    this.base =
      opts.baseUrl ??
      (apiKey.startsWith("dodo_test_")
        ? "https://test.dodopayments.com"
        : "https://live.dodopayments.com");
  }

  async request(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body?: Json,
    opts: { timeoutMs?: number } = {},
  ): Promise<Json> {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 20_000);
    try {
      const res = await fetch(`${this.base}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        redirect: "error",
        signal: ctl.signal,
      });
      if (res.status === 204) return {};
      const data = (await res.json().catch(() => ({}))) as Json;
      if (res.ok) return data;
      const message =
        typeof data.message === "string"
          ? data.message.slice(0, 200)
          : `Dodo Payments answered ${res.status}`;
      if (res.status === 404) throw new PaymentError("not_found", message);
      if (res.status === 422 || res.status === 400)
        throw new PaymentError("declined", message);
      throw new PaymentError("provider_error", message);
    } catch (err) {
      if (err instanceof PaymentError) throw err;
      throw new PaymentError(
        "provider_error",
        err instanceof Error && err.name === "AbortError"
          ? "Dodo Payments took too long to answer"
          : "Couldn't reach Dodo Payments",
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
