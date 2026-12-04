import type { AuditRepository, InvitationRepository, MemberRepository, OrganizationRepository, PlatformUserRepository, UserRepository } from "./contracts/core";
import type { RateLimitRepository, ResetLinkRepository } from "./contracts/auth";
import type { CampaignRepository } from "./contracts/campaign";
import type { GoalRepository } from "./contracts/goal";
import type { ReportRepository } from "./contracts/report";
import type { EmailRepository } from "./contracts/email";
import type { InteractionRepository } from "./contracts/interaction";
import type { InsightsRepository } from "./contracts/insights";
import type { LeadRepository } from "./contracts/lead";
import type { NotificationRepository } from "./contracts/notification";
import type { ShareRepository } from "./contracts/share";
import type { PaymentRecordStore } from "@/server/payments/gateway";
import type { StatsRepository } from "./contracts/stats";
import type { TemplateRepository } from "./contracts/template";

/** Everything the app can read or write, as interfaces. Services receive this, never a database. */
export interface Repositories {
  users: UserRepository;
  platformUsers: PlatformUserRepository;
  organizations: OrganizationRepository;
  members: MemberRepository;
  audit: AuditRepository;
  invitations: InvitationRepository;
  emails: EmailRepository;
  leads: LeadRepository;
  stats: StatsRepository;
  insights: InsightsRepository;
  notifications: NotificationRepository;
  shares: ShareRepository;
  resetLinks: ResetLinkRepository;
  rateLimits: RateLimitRepository;
  templates: TemplateRepository;
  payments: PaymentRecordStore;
  interactions: InteractionRepository;
  campaigns: CampaignRepository;
  goals: GoalRepository;
  reports: ReportRepository;
}
