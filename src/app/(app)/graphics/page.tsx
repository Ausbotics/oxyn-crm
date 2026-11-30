import type { Metadata } from "next";
import { Showroom } from "@/components/celebrate/Showroom";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Celebrations" };

export default async function GraphicsPage() {
  await requireUser();
  return <Showroom />;
}
