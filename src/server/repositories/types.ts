import type {
  AuditRepository,
  InvitationRepository,
  MemberRepository,
  OrganizationRepository,
  PlatformUserRepository,
  UserRepository,
} from "./contracts/core";
import type {
  RateLimitRepository,
  ResetLinkRepository,
} from "./contracts/auth";
import type { CampaignRepository } from "./contracts/campaign";
import type { AgentConnectionRepository } from "./contracts/agents";
import type { CompanyRepository } from "./contracts/company";
import type { OutreachRepository } from "./contracts/outreach";
import type { GoalRepository } from "./contracts/goal";
import type { ReportRepository } from "./contracts/report";
import type { CelebrationSeenRepository, MaintenanceRepository, PersonalDataRepository } from "./contracts/compliance";
import type { EmailRepository } from "./contracts/email";
import type { InteractionRepository } from "./contracts/interaction";
import type { InsightsRepository } from "./contracts/insights";
import type { LeadRepository } from "./contracts/lead";
import type { NotificationRepository } from "./contracts/notification";
import type { ShareRepository } from "./contracts/share";
import type { PaymentRecordStore } from "@/server/payments/gateway";
import type { StatsRepository } from "./contracts/stats";
import type { TemplateRepository } from "./contracts/template";
import type { EmailDraftRepository } from "./contracts/email-draft";
import type { AccessLinkRepository } from "./contracts/access-link";
import type { TodoRepository } from "./contracts/todo";

export interface Repositories {
  users: UserRepository;
  platformUsers: PlatformUserRepository;
  organizations: OrganizationRepository;
  members: MemberRepository;
  audit: AuditRepository;
  invitations: InvitationRepository;
  emails: EmailRepository;
  leads: LeadRepository;
  companies: CompanyRepository;
  outreach: OutreachRepository;
  stats: StatsRepository;
  insights: InsightsRepository;
  notifications: NotificationRepository;
  shares: ShareRepository;
  resetLinks: ResetLinkRepository;
  agents: AgentConnectionRepository;
  rateLimits: RateLimitRepository;
  templates: TemplateRepository;
  emailDrafts: EmailDraftRepository;
  payments: PaymentRecordStore;
  interactions: InteractionRepository;
  accessLinks: AccessLinkRepository;
  campaigns: CampaignRepository;
  goals: GoalRepository;
  todos: TodoRepository;
  reports: ReportRepository;
  personalData: PersonalDataRepository;
  maintenance: MaintenanceRepository;
  celebrationsSeen: CelebrationSeenRepository;
}
