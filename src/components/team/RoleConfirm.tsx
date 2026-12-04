"use client";

import { ROLE_LABEL, type Role } from "./member-types";

/** "Make X an admin?" with Yes and Keep buttons, shown before someone is moved to a lower role. */
export function RoleConfirm({ asking, role, isMe, name, onYes, onKeep }: { asking: Role; role: Role; isMe: boolean; name: string; onYes: () => void; onKeep: () => void }) {
  return (
    <div className="member-confirm" role="group" aria-label={`Confirm the role change for ${isMe ? "yourself" : name}`}>
      <p role="alert">
        {isMe
          ? `Make yourself ${asking === "admin" ? "an admin" : "a member"}? You'll lose ${role} rights, and only another owner can give them back.`
          : `Make ${name} ${asking === "admin" ? "an admin" : "a member"}? They'll lose ${role} rights.`}
      </p>
      <button type="button" className="btn btn-sm" data-armed="" onClick={onYes}>
        {asking === "admin" ? "Yes, make admin" : "Yes, make member"}
      </button>
      <button type="button" className="btn btn-sm btn-quiet" onClick={onKeep}>
        Keep as {ROLE_LABEL[role].toLowerCase()}
      </button>
    </div>
  );
}
