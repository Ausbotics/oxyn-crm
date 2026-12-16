"use client";

import { useState, type KeyboardEvent } from "react";
import { IconMinus, IconPlus } from "@tabler/icons-react";

type Props = {
  name: string;
  id?: string;
  label?: string;
  defaultValue?: number | null;
  placeholder?: string;
  /** Where + and − start from when the box is empty, e.g. the team default. */
  start?: number;
  min?: number;
  max?: number;
  step?: number;
  /** Short unit shown after the number, e.g. "/ week". */
  unit?: string;
  invalid?: boolean;
  onValueChange?: (value: number | null) => void;
};

/** A number box with − and + buttons. It submits as a normal form field; empty means "no value". */
export function NumberStepper({
  name,
  id,
  label,
  defaultValue = null,
  placeholder = "–",
  start,
  min = 0,
  max = 100_000,
  step = 1,
  unit,
  invalid,
  onValueChange,
}: Props) {
  const [text, setText] = useState(defaultValue === null || defaultValue === undefined ? "" : String(defaultValue));
  const value = text === "" ? null : Number(text);

  const set = (next: number | null) => {
    const clean = next === null ? null : Math.min(max, Math.max(min, Math.round(next)));
    setText(clean === null ? "" : String(clean));
    onValueChange?.(clean);
  };
  const bump = (dir: 1 | -1) => {
    const from = value ?? start ?? (dir === 1 ? min - step : min);
    set(from + dir * step);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      bump(e.key === "ArrowUp" ? 1 : -1);
    }
  };

  return (
    <span className={invalid ? "ns ns-bad" : "ns"}>
      <button
        type="button"
        className="ns-btn"
        tabIndex={-1}
        aria-label={`Decrease${label ? ` ${label}` : ""}`}
        disabled={value === null || value <= min}
        onClick={() => bump(-1)}
      >
        <IconMinus size={14} stroke={2.2} />
      </button>
      <input
        id={id}
        name={name}
        aria-label={label}
        aria-invalid={invalid || undefined}
        className="ns-input"
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        size={Math.max(2, String(max).length - 1)}
        onKeyDown={onKey}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, String(max).length);
          if (digits === "") return set(null);
          set(Number(digits));
        }}
      />
      {unit && (
        <span className="ns-unit" aria-hidden="true">
          {unit}
        </span>
      )}
      <button
        type="button"
        className="ns-btn"
        tabIndex={-1}
        aria-label={`Increase${label ? ` ${label}` : ""}`}
        disabled={value !== null && value >= max}
        onClick={() => bump(1)}
      >
        <IconPlus size={14} stroke={2.2} />
      </button>
    </span>
  );
}
