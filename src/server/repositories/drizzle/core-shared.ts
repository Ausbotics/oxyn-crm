import { randomBytes } from "node:crypto";
import type { OrgRole } from "@/db/schema";

export const asRole = (r: string): OrgRole => (r === "owner" || r === "admin" ? r : "member");

export function authId(): string {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(randomBytes(32), (b) => abc[b % abc.length]).join("");
}
