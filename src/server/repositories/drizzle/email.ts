import type { Db } from "@/db";
import type { EmailRepository } from "../contracts/email";
import { DrizzleEmailCompose } from "./email-parts/compose";
import { DrizzleFollowUps } from "./email-parts/follow-ups";
import { DrizzleReplies } from "./email-parts/replies";
import { DrizzleEmailLifecycle } from "./email-parts/lifecycle";
import { DrizzleEmailReads } from "./email-parts/reads";
import { DrizzleEmailTracking } from "./email-parts/tracking";

/**
 * The email repository, built from small query modules (each has one job and its own interface):
 *  compose    - saving a new email / follow-up and claiming its lead
 *  lifecycle  - sent, not sent, delete
 *  follow-ups - reminders and what is due
 *  replies    - "they replied" (ends the chain's reminders)
 *  tracking   - old links in emails sent earlier: forwarding only, nothing recorded
 *  reads      - the email page and the results lists
 * Every tenant method takes the organization id; see ../contracts/email.ts.
 */
export class DrizzleEmailRepository implements EmailRepository {
  private readonly composer: DrizzleEmailCompose;
  private readonly lifecycle: DrizzleEmailLifecycle;
  private readonly followUps: DrizzleFollowUps;
  private readonly replies: DrizzleReplies;
  private readonly tracking: DrizzleEmailTracking;
  private readonly reads: DrizzleEmailReads;

  constructor(db: Db) {
    this.composer = new DrizzleEmailCompose(db);
    this.lifecycle = new DrizzleEmailLifecycle(db);
    this.followUps = new DrizzleFollowUps(db);
    this.replies = new DrizzleReplies(db);
    this.tracking = new DrizzleEmailTracking(db);
    this.reads = new DrizzleEmailReads(db);
  }

  create: EmailRepository["create"] = (...a) => this.composer.create(...a);
  leadLock: EmailRepository["leadLock"] = (...a) => this.composer.leadLock(...a);
  createFollowUp: EmailRepository["createFollowUp"] = (...a) => this.composer.createFollowUp(...a);
  findOwnParent: EmailRepository["findOwnParent"] = (...a) => this.composer.findOwnParent(...a);
  lastSentTo: EmailRepository["lastSentTo"] = (...a) => this.composer.lastSentTo(...a);

  markSent: EmailRepository["markSent"] = (...a) => this.lifecycle.markSent(...a);
  markNotSent: EmailRepository["markNotSent"] = (...a) => this.lifecycle.markNotSent(...a);
  delete: EmailRepository["delete"] = (...a) => this.lifecycle.delete(...a);

  setFollowUp: EmailRepository["setFollowUp"] = (...a) => this.followUps.setFollowUp(...a);
  snoozeFollowUp: EmailRepository["snoozeFollowUp"] = (...a) => this.followUps.snoozeFollowUp(...a);
  doneFollowUp: EmailRepository["doneFollowUp"] = (...a) => this.followUps.doneFollowUp(...a);
  listDue: EmailRepository["listDue"] = (...a) => this.followUps.listDue(...a);
  organizationsWithDue: EmailRepository["organizationsWithDue"] = (...a) => this.followUps.organizationsWithDue(...a);
  onTimeFollowUps: EmailRepository["onTimeFollowUps"] = (...a) => this.followUps.onTimeFollowUps(...a);

  markReplied: EmailRepository["markReplied"] = (...a) => this.replies.markReplied(...a);
  clearReplied: EmailRepository["clearReplied"] = (...a) => this.replies.clearReplied(...a);

  findLink: EmailRepository["findLink"] = (...a) => this.tracking.findLink(...a);

  detail: EmailRepository["detail"] = (...a) => this.reads.detail(...a);
  totals: EmailRepository["totals"] = (...a) => this.reads.totals(...a);
  sentSince: EmailRepository["sentSince"] = (...a) => this.reads.sentSince(...a);
  list: EmailRepository["list"] = (...a) => this.reads.list(...a);
}
