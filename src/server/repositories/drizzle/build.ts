import "server-only";
import { getDb } from "@/db";
import type { Repositories } from "../types";
import {
  DrizzleAuditRepository,
  DrizzleInvitationRepository,
  DrizzleMemberRepository,
  DrizzleOrganizationRepository,
  DrizzleUserRepository,
} from "./core";
import { DrizzleRateLimitRepository, DrizzleResetLinkRepository } from "./auth";
import { DrizzlePlatformUserRepository } from "./platform-users";
import { DrizzleAgentConnectionRepository } from "./agents";
import { DrizzleCampaignRepository } from "./campaign";
import { DrizzleCompanyRepository } from "./company";
import { DrizzleOutreachRepository } from "./outreach";
import { DrizzleGoalRepository } from "./goal";
import { DrizzleReportRepository } from "./report";
import { DrizzleEmailRepository } from "./email";
import { DrizzleInsightsRepository } from "./insights";
import { DrizzleInteractionRepository } from "./interaction";
import { DrizzleAccessLinkRepository } from "./access-link";
import { DrizzleLeadRepository } from "./lead";
import { DrizzleNotificationRepository } from "./notification";
import { DrizzleShareRepository } from "./share";
import { DrizzlePaymentStore } from "./payments";
import { DrizzleStatsRepository } from "./stats";
import { DrizzleTemplateRepository } from "./template";
import { DrizzleEmailDraftRepository } from "./email-draft";
import { DrizzleCelebrationSeenRepository, DrizzleMaintenanceRepository, DrizzlePersonalDataRepository } from "./compliance";
import { DrizzleTodoRepository } from "./todo";

export async function buildDrizzleRepositories(): Promise<Repositories> {
  const db = await getDb();
  return {
    users: new DrizzleUserRepository(db),
    platformUsers: new DrizzlePlatformUserRepository(db),
    organizations: new DrizzleOrganizationRepository(db),
    members: new DrizzleMemberRepository(db),
    audit: new DrizzleAuditRepository(db),
    invitations: new DrizzleInvitationRepository(db),
    emails: new DrizzleEmailRepository(db),
    leads: new DrizzleLeadRepository(db),
    companies: new DrizzleCompanyRepository(db),
    outreach: new DrizzleOutreachRepository(db),
    stats: new DrizzleStatsRepository(db),
    insights: new DrizzleInsightsRepository(db),
    notifications: new DrizzleNotificationRepository(db),
    shares: new DrizzleShareRepository(db),
    resetLinks: new DrizzleResetLinkRepository(db),
    agents: new DrizzleAgentConnectionRepository(db),
    rateLimits: new DrizzleRateLimitRepository(db),
    templates: new DrizzleTemplateRepository(db),
    emailDrafts: new DrizzleEmailDraftRepository(db),
    payments: new DrizzlePaymentStore(db),
    interactions: new DrizzleInteractionRepository(db),
    accessLinks: new DrizzleAccessLinkRepository(db),
    campaigns: new DrizzleCampaignRepository(db),
    todos: new DrizzleTodoRepository(db),
    goals: new DrizzleGoalRepository(db),
    reports: new DrizzleReportRepository(db),
    personalData: new DrizzlePersonalDataRepository(db),
    maintenance: new DrizzleMaintenanceRepository(db),
    celebrationsSeen: new DrizzleCelebrationSeenRepository(db),
  };
}
