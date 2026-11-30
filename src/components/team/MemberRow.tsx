"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { changeRole, makeResetLink, removeMember, setActive } from "@/app/team-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LevelMark } from "@/components/game/LevelMark";
import { SubmitButton } from "@/components/SubmitButton";
import { Avatar } from "@/components/ui";
import { levelFor, points } from "@/lib/game";
import { EditMember } from "./EditMember";
import { ResetLinkButton } from "./ResetLinkButton";

export type Role = "owner" | "admin" | "member";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Can use this organization (account on and not paused here). */
  active: boolean;
  /** Paused in this organization (their other organizations are not affected). */
  paused: boolean;
  /** Emails sent (not counting ones still to be sent). */
  sent: number;
  /** Sent emails that were for a lead from the lead list. */
  leadEmails: number;
  /** Sent emails that were a later step in a chain (a follow-up). */
  followUps: number;
};

const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Admin", member: "Member" };

type Shown = { name: string; email: string };

/**
 * One person: who they are, how many emails they have sent, and what you can do with them.
 * Changing the role, pausing, removing and editing show their result straight away. If the
 * server says no, the row goes back to how it was and says why.
 */
export function MemberRow({ m, isMe, myRole, owners }: { m: Member; isMe: boolean; myRole: Role; owners: number }) {
  const [active, showActive] = useOptimistic(!m.paused, (_before: boolean, next: boolean) => next);
  const accountOff = !m.active && !m.paused;
  const [gone, showGone] = useOptimistic(false, (_before: boolean, next: true) => next);
  const [role, showRole] = useOptimistic<Role, Role>(m.role, (_before, next) => next);
  const [shown, showSaved] = useOptimistic<Shown, Shown>({ name: m.name, email: m.email }, (_before, next) => next);
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();

  if (gone) return null;

  // Owners manage everyone. Admins manage members only. Nobody pauses or removes themselves.
  const canManage = myRole === "owner" || m.role === "member";
  const lastOwner = m.role === "owner" && owners <= 1;
  const roleChoices: Role[] = myRole === "owner" ? ["owner", "admin", "member"] : ["admin", "member"];
  const canChangeRole = canManage && !(isMe && myRole !== "owner") && !lastOwner;

  const allPoints = points({ sent: m.sent, leadEmails: m.leadEmails });
  const level = levelFor(allPoints).level;

  const pickRole = (next: Role) => {
    if (next === role) return;
    setError("");
    startTransition(async () => {
      showRole(next);
      const r = await changeRole(m.id, next);
      if (r.error) setError(r.error);
    });
  };

  return (
    <li className={`member${active && !accountOff ? "" : " member-paused"}`} data-tour="team-row">
      <Avatar name={shown.name} admin={role !== "member"} />

      <div className="member-main">
        <div className="member-name">
          <b className="member-title" title={shown.name}>
            {shown.name}
          </b>
          {isMe && <span className="member-you">(you)</span>}
          <span className="member-level num" data-tip={`${allPoints} ${allPoints === 1 ? "point" : "points"} in all`}>
            <LevelMark level={level} size="sm" decorative />
            Level {level}
          </span>
          {!active && <span className="pill pill-paused">Paused in this organization</span>}
          {active && accountOff && <span className="pill pill-paused">Account switched off</span>}
        </div>
        <span className="member-email" title={shown.email}>
          {shown.email}
        </span>
        <div className="member-stats">
          <span className="num">
            {m.sent === 0
              ? "No emails sent yet"
              : `${m.sent} sent · ${m.leadEmails} to ${m.leadEmails === 1 ? "a lead" : "leads"} · ${m.followUps} ${m.followUps === 1 ? "follow-up" : "follow-ups"}`}
          </span>
        </div>
        {!isMe && canManage && !lastOwner && (
          <div className="member-reset" data-tour="team-reset">
            <ResetLinkButton name={shown.name} make={() => makeResetLink(m.id)} label="Make a password reset link" />
          </div>
        )}
        {error && (
          <p className="member-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="member-actions" data-tour="team-actions">
        {canChangeRole ? (
          <label className="role-pick act-role" data-tour="team-role">
            <span className="sr-only">Role of {shown.name}</span>
            <select className="input role-select" value={role} onChange={(e) => pickRole(e.target.value as Role)}>
              {(roleChoices.includes(role) ? roleChoices : [role, ...roleChoices]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span className="act-role role-fixed" data-tour="team-role-fixed" data-tip={lastOwner ? "Every organization needs an owner" : undefined}>
            {ROLE_LABEL[role]}
          </span>
        )}
        <Link className="btn btn-sm act-main" href={isMe ? "/" : `/?user=${m.id}`} data-tour="team-results" data-tip={isMe ? "Your own results" : `See ${shown.name}'s emails and numbers`}>
          Results
        </Link>
        {(isMe || canManage) && (
          <EditMember id={m.id} name={shown.name} email={shown.email} isMe={isMe} joined onSaving={(values) => showSaved(values)} />
        )}
        {!isMe && canManage && !lastOwner &&
          (active ? (
            <form
              action={async () => {
                setError("");
                showActive(false);
                const r = await setActive(m.id, false);
                if (r.error) setError(r.error);
              }}
              className="act-second confirm"
              data-tour="team-pause"
            >
              <ConfirmButton className="btn btn-sm btn-quiet" label="Pause" confirmLabel="Pause them in this organization?" pendingText="Pausing…" tip="Stops them using this organization until you turn them back on" />
            </form>
          ) : (
            <form
              action={async () => {
                setError("");
                showActive(true);
                const r = await setActive(m.id, true);
                if (r.error) setError(r.error);
              }}
              className="act-second"
              data-tour="team-pause"
            >
              <SubmitButton className="btn btn-sm" pendingText="Turning on…" data-tip="Lets them use this organization again">
                Turn on
              </SubmitButton>
            </form>
          ))}
        {!isMe && canManage && !lastOwner && (
          <form
            action={async () => {
              setError("");
              showGone(true);
              const r = await removeMember(m.id);
              if (r.error) setError(r.error);
            }}
            className="act-delete confirm"
            data-tour="team-remove"
          >
            <ConfirmButton className="btn btn-sm btn-quiet btn-danger" label="Remove" confirmLabel="Remove from the organization?" pendingText="Removing…" tip="Takes them out of this organization. Their emails stay" />
          </form>
        )}
      </div>
    </li>
  );
}
