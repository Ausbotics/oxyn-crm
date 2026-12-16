export type Json = Record<string, unknown>;

export const obj = (v: unknown): Json =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {};
export const text = (v: unknown): string | null =>
  typeof v === "string" && v ? v : null;
export const int = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0;
export const when = (v: unknown): Date | null => {
  const d = typeof v === "string" ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};
export const stringMap = (v: unknown): Record<string, string> =>
  Object.fromEntries(
    Object.entries(obj(v)).flatMap(([k, x]) =>
      typeof x === "string"
        ? [[k, x]]
        : typeof x === "number" || typeof x === "boolean"
          ? [[k, String(x)]]
          : [],
    ),
  );
