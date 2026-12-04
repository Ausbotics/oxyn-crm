import type { Pipeline } from "@/lib/deals";
import type { LeadFilters, LeadFollowUp, LeadInput, LeadRecord, LeadStage } from "@/lib/leads";

/**
 * Lead storage contract. See contracts/core.ts for the rules every repository follows
 * (tenant data is always read and written with an organization id).
 *
 * Every method takes `orgId` and only ever reads or changes that organization's leads.
 * An email address is unique inside one organization (any capitals); two organizations may both have it.
 * `viewerId` is the person looking, for the "Mine" tab and their own due follow-ups.
 */

/** A lead for the list, with the viewer's own due follow-up to that address (or null). Names are added by the service. */
export type LeadListItem = LeadRecord & { followUp: LeadFollowUp | null; activities: number };

export type LeadCounts = {
  open: number;
  held: number;
  contacted: number;
  /** Held or contacted by the viewer. */
  mine: number;
  /** Contacted by the viewer, ever. */
  mineContacted: number;
  /** Contacted by the viewer since `since`. */
  mineSince: number;
  /** How many leads are at each stage. */
  stages: Record<LeadStage, number>;
};

/** The different values already used, for the filter dropdowns and the Add form's suggestions. */
export type LeadChoices = { companies: string[]; industries: string[]; countries: string[]; sources: string[]; tags: string[] };

export type LeadSaveResult = "saved" | "taken" | "missing" | "locked";

export interface LeadRepository {
  /** One page of leads matching the filters, newest first. */
  list(orgId: string, filters: LeadFilters, viewerId: string, page: { limit: number; offset: number }): Promise<LeadListItem[]>;
  /** How many leads match the filters. */
  count(orgId: string, filters: LeadFilters, viewerId: string): Promise<number>;
  /** Totals for the tabs and tiles, in one go. */
  counts(orgId: string, viewerId: string, since: Date): Promise<LeadCounts>;
  /** Leads this person holds right now (made an email, not sent yet), the oldest hold first. */
  heldBy(orgId: string, userId: string, limit: number): Promise<LeadRecord[]>;
  choices(orgId: string, limit: number): Promise<LeadChoices>;
  find(orgId: string, id: string): Promise<LeadRecord | null>;
  /** "taken" when the address is already in this organization's list. */
  create(orgId: string, addedBy: string, input: LeadInput): Promise<{ result: "saved"; id: string } | { result: "taken" }>;
  /** The email itself only changes while the lead is open ("locked" otherwise); "taken" when the new address is already in the list. */
  update(orgId: string, id: string, input: LeadInput): Promise<LeadSaveResult>;
  /** Adds many at once, all or nothing. Addresses already in this organization's list are skipped. Returns how many were added. */
  insertMany(orgId: string, addedBy: string, inputs: LeadInput[]): Promise<number>;
  /** Deletes one lead, only while it is open. Returns the lead as it was, or null when nothing was deleted. */
  deleteOpen(orgId: string, id: string): Promise<LeadRecord | null>;
  /** Deletes every lead matching the filters (held and contacted ones too). Returns how many went. */
  deleteMatching(orgId: string, filters: LeadFilters, viewerId: string): Promise<number>;
  /** Makes a held or contacted lead open again. Returns the lead as it was before, or null when it was already open or isn't there. */
  unlock(orgId: string, id: string): Promise<LeadRecord | null>;
  /** Holds an open lead for this person without an email (one statement). False when it is held, contacted or missing. */
  hold(orgId: string, id: string, userId: string): Promise<boolean>;
  /** Sets (or, with null, clears) where a lead stands. With `onlyIfEmpty` it changes nothing when a stage is already set. False when nothing changed. */
  setStage(orgId: string, id: string, stage: LeadStage | null, opts?: { onlyIfEmpty?: boolean }): Promise<boolean>;
  /** Sets what the deal is worth and when it should close (null clears). False when the lead isn't there. */
  setDeal(orgId: string, id: string, deal: { value: number | null; closeOn: string | null }): Promise<boolean>;
  /** Leads at each stage with their deal value, and the leads moved to "won" on or after `wonSince`. */
  pipeline(orgId: string, wonSince: Date): Promise<Pipeline>;
  /** Sets "replied" on the lead with this address, only when it has no stage yet. Returns the lead it changed, or null. */
  markReplied(orgId: string, address: string): Promise<{ id: string } | null>;
  /** Adds one line to the end of a lead's notes (one statement, so two people adding at once keep both). False when the lead isn't there. */
  appendNote(orgId: string, id: string, line: string): Promise<boolean>;
  /**
   * Leads someone contacted before `before` that never got a reply or a stage: gone cold. Oldest contact first.
   * `total` is how many there are. With `since`, `fresh` counts (and `rows` lists) only the ones contacted after it,
   * i.e. the ones that went cold since then; without it `rows` are the first `limit` of all of them.
   */
  cold(orgId: string, opts: { before: Date; since?: Date; limit: number; heldBy?: string }): Promise<{ total: number; fresh: number; rows: LeadRecord[] }>;
  /** Leads matching the filters for a spreadsheet file, newest first. */
  exportRows(orgId: string, filters: LeadFilters, viewerId: string, limit: number): Promise<LeadRecord[]>;
}
