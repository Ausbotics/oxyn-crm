/**
 * CSV for downloads. Every cell is quoted when needed, and a cell that starts with = + - @ (or a tab or return) gets a
 * leading apostrophe so a spreadsheet never runs it as a formula. A byte-order mark makes Excel read UTF-8 (names with accents).
 */
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return `﻿${[header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
