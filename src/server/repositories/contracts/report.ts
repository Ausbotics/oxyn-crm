/** Counts over a stretch of time, for goals, the Monday summary and exports. Every method takes the organization id. */
export type PersonActivity = { userId: string; activities: number; meetings: number };
export type DealTotals = { won: number; wonValue: number; reachedMeeting: number };
export type ExportActivity = { at: Date; kind: string; person: string | null; leadEmail: string; leadName: string | null; note: string; followUp: boolean; replied: boolean };

export interface ReportRepository {
  /** Per person between `from` and `to`: emails sent plus touchpoints logged (activities) and meetings logged. */
  perPerson(orgId: string, from: Date, to: Date): Promise<PersonActivity[]>;
  /** Emails that got a marked reply between `from` and `to`. */
  replies(orgId: string, from: Date, to: Date): Promise<number>;
  /** Leads that moved to Won (with their deal value) or to Meeting between `from` and `to`. */
  deals(orgId: string, from: Date, to: Date): Promise<DealTotals>;
  /** Everything logged on leads (emails sent and touchpoints), newest first. */
  activities(orgId: string, limit: number): Promise<ExportActivity[]>;
}
