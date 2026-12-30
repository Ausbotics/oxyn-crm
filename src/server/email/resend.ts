import "server-only";
import { env } from "@/env";

export type Mail = { to: string; subject: string; html: string; text: string };

/**
 * `failed` means it surely wasn't sent, so it is safe to try again. `unknown` means the connection broke or timed
 * out after we asked: it may have gone out, so sending again could make a duplicate.
 */
export type SendResult = { status: "sent" } | { status: "failed" | "unknown"; error: string };

const TIMEOUT_MS = 10_000;

export const emailIsSetUp = (): boolean => env.email !== null;

export async function sendMail(mail: Mail): Promise<SendResult> {
  const config = env.email;
  if (!config) return { status: "failed", error: "email is not set up" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.from, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    // Only the status: the response's message can repeat the person's address.
    return res.ok ? { status: "sent" } : { status: "failed", error: `Resend answered ${res.status}` };
  } catch {
    return { status: "unknown", error: "couldn't reach Resend" };
  }
}
