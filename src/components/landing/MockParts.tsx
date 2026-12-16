import type { ReactNode } from "react";

// Each made-up person has a hand-inked portrait in public/landing/people, in the style of the page's illustrations.
const PEOPLE = new Set([
  "priya-sharma", "ines-moreau", "maya-chen", "asha-rao", "dana-lee", "ruth-adeyemi",
  "sam-ortiz", "li-wei", "tom-becker", "leo-park", "arjun-mehta", "you",
]);

function slugFor(name: string) {
  const slug = name === "Y" ? "you" : name.toLowerCase().replace(/\s+/g, "-");
  return PEOPLE.has(slug) ? slug : "you";
}

/** A small inked portrait. Decorative: the name always sits beside it. */
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span className="ld-av" style={{ width: size, height: size }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/landing/people/${slugFor(name)}.svg`} alt="" width={size} height={size} decoding="async" />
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
