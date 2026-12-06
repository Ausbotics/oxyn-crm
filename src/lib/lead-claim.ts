import type {
  LastSentRecord,
  NewEmailInput,
  NewFollowUpInput,
} from "@/server/repositories/contracts/email";

export type NewEmail = NewEmailInput;
export type NewFollowUp = NewFollowUpInput;
export type LastSent = LastSentRecord | null;
