import type { TemplateInput, TemplateRecord } from "@/lib/templates";

export interface TemplateRepository {
  list(orgId: string, limit: number): Promise<TemplateRecord[]>;
  find(orgId: string, id: string): Promise<TemplateRecord | null>;
  count(orgId: string): Promise<number>;
  create(orgId: string, createdBy: string, input: TemplateInput): Promise<TemplateRecord>;
  update(orgId: string, id: string, input: TemplateInput): Promise<boolean>;
  delete(orgId: string, id: string): Promise<boolean>;
}
