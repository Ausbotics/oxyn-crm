import { INTERACTION_CHANNELS, type InteractionChannel } from "@/domain/types";

export { INTERACTION_CHANNELS, type InteractionChannel };
export const MAX_INTERACTION_NOTE = 1_000;

export const CHANNEL_LABEL: Record<InteractionChannel, string> = {
  linkedin: "LinkedIn",
  call: "Call",
  whatsapp: "WhatsApp",
  meeting: "Meeting",
  informal: "Informal chat",
  other: "Other",
};
export const isChannel = (v: unknown): v is InteractionChannel => typeof v === "string" && (INTERACTION_CHANNELS as readonly string[]).includes(v);

export type InteractionRecord = {
  id: string;
  leadId: string;
  userId: string | null;
  userName: string | null;
  channel: InteractionChannel;
  note: string;
  happenedAt: Date;
  remindAt: Date | null;
  reminderDone: boolean;
};

export type DueTouchpoint = { id: string; leadId: string; email: string; name: string | null; channel: InteractionChannel; note: string; dueAt: Date };
