import type { LeadStage, LeadState } from "@/lib/leads";

export type PersonActivity = {
  userId: string;
  activities: number;
  meetings: number;
};
export type DealTotals = {
  won: number;
  wonValue: number;
  reachedMeeting: number;
};
export type ExportActivity = {
  at: Date;
  kind: string;
  person: string | null;
  leadEmail: string;
  leadName: string | null;
  note: string;
  followUp: boolean;
  replied: boolean;
};
export type ExportLead = {
  email: string;
  name: string | null;
  company: string | null;
  city: string | null;
  state: LeadState;
  country: string | null;
  industry: string | null;
  source: string | null;
  tags: string | null;
  stage: LeadStage | null;
  dealValue: number | null;
  closeOn: string | null;
  activities: number;
  contactedAt: Date | null;
  notes: string | null;
  createdAt: Date;
};
export type ExportPayment = {
  id: string;
  createdAt: Date;
  status: string;
  amountMinor: number;
  currency: string;
  refundedMinor: number;
  description: string | null;
};

export type ExportCursor = { at: string; id: string };
export type ExportPage<T> = { rows: T[]; next: ExportCursor | null };

export interface ReportRepository {
  perPerson(
    orgId: string,
    from: Date,
    to: Date,
    userId?: string,
  ): Promise<PersonActivity[]>;
  replies(orgId: string, from: Date, to: Date): Promise<number>;
  deals(orgId: string, from: Date, to: Date): Promise<DealTotals>;
  exportLeads(
    orgId: string,
    after: ExportCursor | null,
    limit: number,
  ): Promise<ExportPage<ExportLead>>;
  exportEmails(
    orgId: string,
    after: ExportCursor | null,
    limit: number,
  ): Promise<ExportPage<ExportActivity>>;
  exportTouchpoints(
    orgId: string,
    after: ExportCursor | null,
    limit: number,
  ): Promise<ExportPage<ExportActivity>>;
  exportPayments(
    orgId: string,
    after: ExportCursor | null,
    limit: number,
  ): Promise<ExportPage<ExportPayment>>;
}
