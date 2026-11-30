"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { SHARE_KINDS, type ShareKind } from "@/domain/types";
import { requireUser } from "@/lib/auth";
import { baseUrl } from "@/lib/request";
import { ctxOf, service } from "@/server/services/base";
import { ShareService, type Expiry, type ShareState } from "@/server/services/share.service";

export type ShareReply<T = unknown> = ({ ok: true } & T) | { ok: false; message: string };

const asKind = (k: string): ShareKind | null => ((SHARE_KINDS as readonly string[]).includes(k) ? (k as ShareKind) : null);
const BAD: { ok: false; message: string } = { ok: false, message: "Something went wrong. Please try again." };

async function run<T>(kind: string, fn: (s: ShareService, ctx: ReturnType<typeof ctxOf>, kind: ShareKind) => Promise<ShareReply<T>>): Promise<ShareReply<T>> {
  const k = asKind(kind);
  if (!k) return BAD;
  const user = await requireUser();
  try {
    return await fn(await service(ShareService), ctxOf(user), k);
  } catch (err) {
    console.error("[openrate] share action failed", err);
    return BAD;
  }
}

/** What the Share menu shows for one thing: its link (if any), and the teammates you can pick. */
export async function getShareState(kind: string, targetId?: string | null): Promise<ShareReply<{ state: ShareState; base: string }>> {
  const base = baseUrl(await headers());
  const r = await run(kind, (s, ctx, k) => s.state(ctx, k, targetId));
  return r.ok ? { ok: true, state: r.state, base } : r;
}

/** Makes a read-only link anyone can open. Returns its full address. */
export async function createShareLink(kind: string, targetId: string | null | undefined, expiry: string): Promise<ShareReply<{ url: string }>> {
  const base = baseUrl(await headers());
  const exp: Expiry = expiry === "7" || expiry === "30" ? expiry : "never";
  const r = await run(kind, (s, ctx, k) => s.createLink(ctx, k, targetId, exp));
  revalidatePath("/shares");
  return r.ok ? { ok: true, url: `${base}${r.path}` } : r;
}

export async function shareWithTeammate(kind: string, targetId: string | null | undefined, userId: string, message: string): Promise<ShareReply<{ name: string }>> {
  const r = await run(kind, (s, ctx, k) => s.shareWithTeammate(ctx, k, targetId, userId, message));
  revalidatePath("/shares");
  return r;
}

/** Turns the public link off. Anyone who has it sees "no longer available" from now on. */
export async function stopSharing(kind: string, targetId?: string | null): Promise<ShareReply> {
  const r = await run(kind, (s, ctx, k) => s.stopSharing(ctx, k, targetId));
  revalidatePath("/shares");
  if (kind === "email" && targetId) revalidatePath(`/emails/${targetId}`);
  return r;
}

/** From the Shared page: switch one share off. */
export async function revokeShare(shareId: string): Promise<ShareReply> {
  const user = await requireUser();
  try {
    const r = await (await service(ShareService)).revoke(ctxOf(user), shareId);
    revalidatePath("/shares");
    return r;
  } catch (err) {
    console.error("[openrate] revoke failed", err);
    return BAD;
  }
}
