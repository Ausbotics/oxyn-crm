"use client";

import { useEffect, useState } from "react";
import { longWhen, shortWhen, zoneName } from "@/lib/when";

export function When({
  at,
  fallback = "—",
}: {
  at: string | null;
  fallback?: string;
}) {
  const [text, setText] = useState<{ short: string; full: string } | null>(
    null,
  );

  useEffect(() => {
    if (!at) return;
    const d = new Date(at);
    setText({ short: shortWhen(d), full: longWhen(d) });
  }, [at]);

  if (!at) return <span className="faint">{fallback}</span>;
  return (
    <time dateTime={at} data-tip={text?.full}>
      {text?.short ?? " "}
    </time>
  );
}

export function TimeZoneNote({
  className = "small faint",
}: {
  className?: string;
}) {
  const [name, setName] = useState("");
  useEffect(() => setName(zoneName()), []);
  return (
    <p className={className}>{name ? `Times are shown in ${name}.` : " "}</p>
  );
}
