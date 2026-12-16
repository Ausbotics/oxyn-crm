"use server";

import { revalidatePath } from "next/cache";
import { requireViewer } from "@/lib/auth";
import { service } from "@/server/services/base";
import { ConnectedAgentService } from "@/server/services/connected-agent.service";

export async function disconnectAgent(form: FormData) {
  const me = await requireViewer();
  const id = form.get("id");
  if (typeof id !== "string" || !id || id.length > 100) return;
  await (await service(ConnectedAgentService)).disconnect(me.id, id);
  revalidatePath("/settings");
}
