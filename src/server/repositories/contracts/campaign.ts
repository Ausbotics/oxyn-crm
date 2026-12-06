import type {
  CampaignCounts,
  CampaignInput,
  CampaignRecord,
} from "@/lib/campaigns";

export interface CampaignRepository {
  list(orgId: string, limit: number): Promise<CampaignRecord[]>;
  count(orgId: string): Promise<number>;
  create(
    orgId: string,
    createdBy: string,
    input: CampaignInput,
  ): Promise<CampaignRecord>;
  archive(orgId: string, id: string): Promise<boolean>;
  counts(
    orgId: string,
    window: { from: Date; to: Date; tag: string | null },
  ): Promise<CampaignCounts>;
  countsMany(
    orgId: string,
    windows: { id: string; from: Date; to: Date; tag: string | null }[],
  ): Promise<Map<string, CampaignCounts>>;
}
