const FORMULA_START = /^(?:\s*[=+\-@]|[\t\r\n])/;

export const CSV_BOM = "﻿";

export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  if ((typeof v === "number" && Number.isFinite(v)) || typeof v === "bigint")
    return String(v);
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvRow(cells: unknown[]): string {
  return `${cells.map(csvCell).join(",")}\r\n`;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return `${CSV_BOM}${[header, ...rows].map(csvRow).join("")}`;
}
