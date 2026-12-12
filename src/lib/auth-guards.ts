import { redirect } from "next/navigation";
import { getViewer } from "./auth-session";
import type { User, Viewer } from "./auth-types";

export async function requireUser(): Promise<User> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (!v.orgId)
    redirect(
      v.platformRole === "superadmin" ? "/admin" : "/signup/organization",
    );
  return v as User;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

export async function requireOwner(): Promise<User> {
  const user = await requireUser();
  if (user.orgRole !== "owner") redirect("/");
  return user;
}

export async function requireSuperAdmin(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (v.platformRole !== "superadmin") redirect("/");
  return v;
}

export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  return v;
}
