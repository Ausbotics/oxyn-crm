import type { CampaignCounts, CampaignInput, CampaignRecord } from "@/lib/campaigns";

/** Campaigns and their targets. Every method takes the organization id and only touches that organization's data. */
export interface CampaignRepository {
  /** Newest first, archived ones left out. */
  list(orgId: string, limit: number): Promise<CampaignRecord[]>;
  count(orgId: string): Promise<number>;
  create(orgId: string, createdBy: string, input: CampaignInput): Promise<CampaignRecord>;
  /** False when it isn't in this organization. */
  archive(orgId: string, id: string): Promise<boolean>;
  /**
   * What was done between `from` and `to`: emails sent and touchpoints logged, per kind and per person. With `tag`, only
   * on leads that have that tag.
   */
  counts(orgId: string, window: { from: Date; to: Date; tag: string | null }): Promise<CampaignCounts>;
}
