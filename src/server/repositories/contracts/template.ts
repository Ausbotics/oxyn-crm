import type { TemplateInput, TemplateRecord } from "@/lib/templates";

/**
 * Saved email templates. See contracts/core.ts for the rules every repository follows: every method takes the
 * organization id and only ever reads or changes that organization's templates (they are shared by the whole team).
 */
export interface TemplateRepository {
  /** All of the organization's templates, by name. */
  list(orgId: string, limit: number): Promise<TemplateRecord[]>;
  find(orgId: string, id: string): Promise<TemplateRecord | null>;
  count(orgId: string): Promise<number>;
  create(orgId: string, createdBy: string, input: TemplateInput): Promise<TemplateRecord>;
  /** False when the template isn't in this organization. */
  update(orgId: string, id: string, input: TemplateInput): Promise<boolean>;
  /** False when the template isn't in this organization. */
  delete(orgId: string, id: string): Promise<boolean>;
}
