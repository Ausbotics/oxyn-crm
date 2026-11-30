/*
 * Saving an email and claiming its lead now lives in the email repository, still as ONE statement each
 * (so two people can never both email the same lead), and always inside one organization:
 *   src/server/repositories/drizzle/email.ts  create / createFollowUp / markSent / markNotSent / delete
 * Business rules (who may, what the refusal message says) are in src/server/services/email.service.ts.
 * This file keeps the shared types so the Track pop-up (a browser component) can name them.
 */
import type { LastSentRecord, NewEmailInput, NewFollowUpInput } from "@/server/repositories/contracts/email";

export type NewEmail = NewEmailInput;
export type NewFollowUp = NewFollowUpInput;
export type LastSent = LastSentRecord | null;
