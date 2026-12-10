import type {
  CampaignCounts,
  CampaignField,
  CampaignMetric,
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
  update(orgId: string, id: string, input: CampaignInput): Promise<boolean>;
  archive(orgId: string, id: string): Promise<boolean>;
  counts(
    orgId: string,
    window: { from: Date; to: Date; tag: string | null },
  ): Promise<CampaignCounts>;
  countsMany(
    orgId: string,
    windows: { id: string; from: Date; to: Date; tag: string | null }[],
  ): Promise<Map<string, CampaignCounts>>;
  find(orgId: string, id: string): Promise<CampaignRecord | null>;
  metricsMany(campaignIds: string[]): Promise<Map<string, CampaignMetric[]>>;
  countMetrics(campaignId: string): Promise<number>;
  addMetric(
    campaignId: string,
    v: { name: string; unit: string | null; baseline: number | null; target: number | null },
  ): Promise<void>;
  updateMetric(
    campaignId: string,
    metricId: string,
    v: { name: string; unit: string | null; baseline: number | null; target: number | null },
  ): Promise<boolean>;
  removeMetric(campaignId: string, metricId: string): Promise<boolean>;
  hasMetric(campaignId: string, metricId: string): Promise<boolean>;
  upsertEntry(
    metricId: string,
    day: string,
    value: number,
    userId: string,
  ): Promise<void>;
  deleteEntry(campaignId: string, metricId: string, day: string): Promise<boolean>;
  myTargets(campaignId: string, userId: string): Promise<{ kind: string; target: number }[]>;
  setMyTargets(
    campaignId: string,
    userId: string,
    set: { kind: string; target: number }[],
    clear: string[],
  ): Promise<void>;
  fields(campaignId: string): Promise<CampaignField[]>;
  countFields(campaignId: string): Promise<number>;
  addField(campaignId: string, v: { label: string; value: string }): Promise<void>;
  updateField(
    campaignId: string,
    fieldId: string,
    v: { label: string; value: string },
  ): Promise<boolean>;
  removeField(campaignId: string, fieldId: string): Promise<boolean>;
}
