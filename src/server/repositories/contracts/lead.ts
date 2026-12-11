import type { Pipeline } from "@/lib/deals";
import type {
  LeadFilters,
  LeadFollowUp,
  LeadInput,
  LeadRecord,
  LeadStage,
} from "@/lib/leads";

export type LeadListItem = LeadRecord & {
  followUp: LeadFollowUp | null;
  activities: number;
};

export type LeadCounts = {
  open: number;
  held: number;
  contacted: number;
  mine: number;
  mineContacted: number;
  mineSince: number;
  stages: Record<LeadStage, number>;
};

export type LeadChoices = {
  companies: string[];
  industries: string[];
  countries: string[];
  sources: string[];
  tags: string[];
};

export type LeadSaveResult = "saved" | "taken" | "missing" | "locked";

export interface LeadRepository {
  list(
    orgId: string,
    filters: LeadFilters,
    viewerId: string,
    page: { limit: number; offset: number },
  ): Promise<LeadListItem[]>;
  count(orgId: string, filters: LeadFilters, viewerId: string): Promise<number>;
  /** Every lead in the organization, for plan limits. */
  total(orgId: string): Promise<number>;
  counts(orgId: string, viewerId: string, since: Date): Promise<LeadCounts>;
  heldBy(orgId: string, userId: string, limit: number): Promise<LeadRecord[]>;
  choices(orgId: string, limit: number): Promise<LeadChoices>;
  find(orgId: string, id: string): Promise<LeadRecord | null>;
  /** Leads linked to a company, newest first. */
  byCompany(orgId: string, companyId: string, limit: number): Promise<{ total: number; rows: LeadRecord[] }>;
  create(
    orgId: string,
    addedBy: string,
    input: LeadInput,
  ): Promise<{ result: "saved"; id: string } | { result: "taken" }>;
  update(orgId: string, id: string, input: LeadInput): Promise<LeadSaveResult>;
  insertMany(
    orgId: string,
    addedBy: string,
    inputs: LeadInput[],
  ): Promise<number>;
  deleteOpen(orgId: string, id: string): Promise<LeadRecord | null>;
  deleteMatching(
    orgId: string,
    filters: LeadFilters,
    viewerId: string,
  ): Promise<number>;
  unlock(orgId: string, id: string): Promise<LeadRecord | null>;
  hold(orgId: string, id: string, userId: string): Promise<boolean>;
  /** Marks the lead verified by userId, or clears it when userId is null. False if the lead isn't there. */
  setVerified(orgId: string, id: string, userId: string | null): Promise<boolean>;
  setStage(
    orgId: string,
    id: string,
    stage: LeadStage | null,
    opts?: { onlyIfEmpty?: boolean; userId?: string | null },
  ): Promise<boolean>;
  setDeal(
    orgId: string,
    id: string,
    deal: { value: number | null; closeOn: string | null },
    opts?: { heldBy?: string },
  ): Promise<boolean>;
  pipeline(orgId: string, wonSince: Date): Promise<Pipeline>;
  markReplied(
    orgId: string,
    address: string,
    userId?: string | null,
  ): Promise<{ id: string } | null>;
  appendNote(orgId: string, id: string, line: string): Promise<boolean>;
  cold(
    orgId: string,
    opts: { before: Date; since?: Date; limit: number; heldBy?: string },
  ): Promise<{ total: number; fresh: number; rows: LeadRecord[] }>;
  exportRows(
    orgId: string,
    filters: LeadFilters,
    viewerId: string,
    limit: number,
  ): Promise<LeadRecord[]>;
}
