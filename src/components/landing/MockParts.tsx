import type { ReactNode } from "react";

/*
 * Pieces of the app's own look, for the examples of the app on the landing page.
 * They use the app's real classes where they exist (.tag for statuses), so the examples match the product.
 * No hooks here: server sections and the animated client pieces can both use them.
 */

export type Hue = "blue" | "green" | "orange" | "purple" | "pink" | "teal" | "gold" | "red";

/** A round avatar with initials, in one of the game colours (each person keeps one colour). */
export function Avatar({ name, hue, size = 32, solid = false }: { name: string; hue: Hue; size?: number; solid?: boolean }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      className={`ld-av ld-h-${hue}${solid ? " ld-av-solid" : ""}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      aria-hidden="true"
    >
      {solid ? initials[0] : initials}
    </span>
  );
}

export type Status = "draft" | "sent" | "lead";

const STATUS_LABEL: Record<Status, string> = {
  draft: "Not sent yet",
  sent: "Sent",
  lead: "Contacted",
};

/** The app's status pill: dashed not sent yet, grey sent, green a lead contacted. */
export function StatusTag({ status, label }: { status: Status; label?: string }) {
  return <span className={`tag t-${status} ld-tag`}>{label ?? STATUS_LABEL[status]}</span>;
}

/** A small note for examples that show made-up names, so nobody mistakes them for real people. */
export function ExampleNote({ children = "An example. The names are made up." }: { children?: ReactNode }) {
  return <p className="ld-example">{children}</p>;
}
