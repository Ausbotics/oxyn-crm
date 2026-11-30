"use server";

/**
 * Invitations and team members. Rules live in the service (src/server/services/team.service.ts).
 * Signing out is in session-actions.ts; organizations are in organization-actions.ts.
 */

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import type { OrgRole } from "@/domain/types";
import { requireUser, requireViewer } from "@/lib/auth";
import { baseUrl } from "@/lib/request";
import { ctxOf, service } from "@/server/services/base";
import { TeamService } from "@/server/services/team.service";
import { problem, text } from "./action-helpers";

const asRole = (v: string): OrgRole | null => (v === "owner" || v === "admin" || v === "member" ? v : null);

async function inviteLink(id: string) {
  return `${baseUrl(await headers())}/invite/${id}`;
}

/* ---------- Invitations ---------- */

export type InviteState = { error?: string; link?: string; email?: string; at?: number };

export async function inviteMember(_prev: InviteState, form: FormData): Promise<InviteState> {
  const user = await requireUser();
  const email = text(form, "email").toLowerCase();
  const role = asRole(text(form, "role")) ?? "member";
  try {
    const inv = await (await service(TeamService)).invite(ctxOf(user), { email, role });
    revalidatePath("/team");
    return { link: await inviteLink(inv.id), email: inv.email, at: Date.now() };
  } catch (err) {
    return { ...problem(err, "could not invite"), email };
  }
}

export async function resendInvite(invitationId: string): Promise<InviteState> {
  const user = await requireUser();
  try {
    const inv = await (await service(TeamService)).resend(ctxOf(user), invitationId);
    revalidatePath("/team");
    return { link: await inviteLink(inv.id), email: inv.email, at: Date.now() };
  } catch (err) {
    return problem(err, "could not renew invite");
  }
}

export async function cancelInvite(invitationId: string): Promise<{ error?: string }> {
  const user = await requireUser();
  try {
    await (await service(TeamService)).cancel(ctxOf(user), invitationId);
  } catch (err) {
    return problem(err, "could not cancel invite");
  }
  revalidatePath("/team");
  return {};
}

/** Called by the invite page right after Better Auth accepted the invitation. */
export async function inviteAccepted(invitationId: string): Promise<{ next: string }> {
  const viewer = await requireViewer();
  await (await service(TeamService)).joined(viewer, invitationId).catch((err) => console.error("[openrate] after joining", err));
  return { next: viewer.onboardedAt ? "/" : "/onboarding" };
}

/* ---------- Team ---------- */

export async function changeRole(userId: string, role: string): Promise<{ error?: string }> {
  const user = await requireUser();
  const next = asRole(role);
  if (!next) return { error: "Pick owner, admin or member." };
  try {
    await (await service(TeamService)).setRole(ctxOf(user), userId, next);
  } catch (err) {
    return problem(err, "could not change role");
  }
  revalidatePath("/team");
  return {};
}

export async function setActive(userId: string, active: boolean): Promise<{ error?: string }> {
  const user = await requireUser();
  try {
    await (await service(TeamService)).setActive(ctxOf(user), userId, active);
  } catch (err) {
    return problem(err, "could not pause");
  }
  revalidatePath("/team");
  return {};
}

export type ResetLinkResult = { error?: string; url?: string; expiresAt?: string };

/** An owner or admin makes a password reset link for someone in their organization (nothing is emailed). */
export async function makeResetLink(userId: string): Promise<ResetLinkResult> {
  const user = await requireUser();
  try {
    const link = await (await service(TeamService)).resetLink(ctxOf(user), userId);
    revalidatePath("/team");
    return { url: link.url, expiresAt: link.expiresAt.toISOString() };
  } catch (err) {
    return problem(err, "could not make reset link");
  }
}

export async function removeMember(userId: string): Promise<{ error?: string }> {
  const user = await requireUser();
  try {
    await (await service(TeamService)).remove(ctxOf(user), userId);
  } catch (err) {
    return problem(err, "could not remove");
  }
  revalidatePath("/team");
  return {};
}

export type EditMemberState = {
  error?: string;
  field?: "name" | "email";
  /** What was typed, so it is still there after a problem. */
  values?: { name: string; email: string };
  saved?: number;
};

/** An admin changes someone's name or the email they sign in with. */
export async function updateMember(userId: string, _prev: EditMemberState, form: FormData): Promise<EditMemberState> {
  const user = await requireUser();
  const values = { name: text(form, "name").slice(0, 80), email: text(form, "email").toLowerCase() };
  try {
    await (await service(TeamService)).updateMember(ctxOf(user), userId, values);
  } catch (err) {
    const p = problem(err, "could not update person");
    return { error: p.error, field: p.field === "name" || p.field === "email" ? p.field : undefined, values };
  }
  revalidatePath("/", "layout");
  return { saved: Date.now() };
}
