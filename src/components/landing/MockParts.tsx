import type { ReactNode } from "react";

export type Hue = "blue" | "green" | "orange" | "purple" | "pink" | "teal" | "gold" | "red";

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

export function StatusTag({ status, label }: { status: Status; label?: string }) {
  return <span className={`tag t-${status} ld-tag`}>{label ?? STATUS_LABEL[status]}</span>;
}

export function ExampleNote({ children = "An example. The names are made up." }: { children?: ReactNode }) {
  return <p className="ld-example">{children}</p>;
}
