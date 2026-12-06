"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { PendingLabel } from "./SubmitButton";

export function ConfirmButton({
  label,
  confirmLabel,
  pendingText = "Working…",
  className = "",
  tip,
}: {
  label: string;
  confirmLabel: string;
  pendingText?: string;
  className?: string;
  tip?: string;
}) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();
  return (
    <button
      type={armed ? "submit" : "button"}
      className={`${className} tb`}
      disabled={pending}
      aria-busy={pending || undefined}
      data-tip={tip}
      data-armed={armed && !pending ? "" : undefined}
      onClick={(e) => {
        if (!armed) {
          e.preventDefault();
          setArmed(true);
          window.setTimeout(() => setArmed(false), 4000);
        }
      }}
    >
      <PendingLabel pending={pending} pendingText={pendingText}>
        {armed ? confirmLabel : label}
      </PendingLabel>
    </button>
  );
}
