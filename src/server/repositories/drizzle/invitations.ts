import { and, desc, eq, isNull, or, sql, type SQL } from "drizzle-orm";
import { randomToken } from "@/lib/ids";
import { hashToken, openToken, sealToken } from "@/server/crypto/link-token";
import type { Db } from "@/db";
import { invitations, organizations, users, type OrgRole } from "@/db/schema";
import type {
  InvitationDetail,
  InvitationRecord,
  InvitationRepository,
  InvitationStatus,
} from "../contracts/core";
import { asRole, authId } from "./core-shared";

const inviteCols = {
  id: invitations.id,
  orgId: invitations.organizationId,
  email: invitations.email,
  role: invitations.role,
  status: invitations.status,
  inviterId: invitations.inviterId,
  inviterName: users.name,
  expiresAt: invitations.expiresAt,
  createdAt: invitations.createdAt,
  tokenSealed: invitations.tokenSealed,
};

const asStatus = (s: string): InvitationStatus => (s === "accepted" || s === "rejected" || s === "canceled" ? s : "pending");
const asInvite = <T extends { id: string; role: string; status: string; tokenSealed: string | null }>({ tokenSealed, ...r }: T) => ({
  ...r,
  role: asRole(r.role),
  status: asStatus(r.status),
  linkToken: openToken(tokenSealed) ?? r.id,
});

function newLinkToken() {
  const token = randomToken(32);
  return { tokenHash: hashToken(token), tokenSealed: sealToken(token) };
}

export class DrizzleInvitationRepository implements InvitationRepository {
  constructor(private readonly db: Db) {}

  async create(input: { orgId: string; email: string; role: OrgRole; inviterId: string; expiresAt: Date }): Promise<InvitationRecord> {
    const [row] = await this.db
      .insert(invitations)
      .values({ id: authId(), organizationId: input.orgId, email: input.email.trim().toLowerCase(), role: input.role, status: "pending", inviterId: input.inviterId, expiresAt: input.expiresAt, ...newLinkToken() })
      .returning({ id: invitations.id });
    return (await this.findInOrg(input.orgId, row.id))!;
  }

  async listPending(orgId: string): Promise<InvitationRecord[]> {
    const rows = await this.db
      .select(inviteCols)
      .from(invitations)
      .leftJoin(users, eq(users.id, invitations.inviterId))
      .where(and(eq(invitations.organizationId, orgId), eq(invitations.status, "pending")))
      .orderBy(desc(invitations.createdAt));
    return rows.map(asInvite);
  }

  async findInOrg(orgId: string, id: string): Promise<InvitationRecord | null> {
    const [row] = await this.db
      .select(inviteCols)
      .from(invitations)
      .leftJoin(users, eq(users.id, invitations.inviterId))
      .where(and(eq(invitations.organizationId, orgId), eq(invitations.id, id)))
      .limit(1);
    return row ? asInvite(row) : null;
  }

  /** `token` is the secret from the invite link. Invites made before link tokens existed are found by id. */
  async findDetail(token: string): Promise<InvitationDetail | null> {
    return this.detailWhere(or(eq(invitations.tokenHash, hashToken(token)), and(isNull(invitations.tokenHash), eq(invitations.id, token)))!);
  }

  /** By row id: only for server code that already holds a trusted invitation id. */
  async findDetailById(id: string): Promise<InvitationDetail | null> {
    return this.detailWhere(eq(invitations.id, id));
  }

  private async detailWhere(where: SQL): Promise<InvitationDetail | null> {
    const [row] = await this.db
      .select({
        ...inviteCols,
        inviterEmail: users.email,
        orgName: organizations.name,
        orgSlug: organizations.slug,
        orgSuspendedAt: organizations.suspendedAt,
      })
      .from(invitations)
      .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
      .leftJoin(users, eq(users.id, invitations.inviterId))
      .where(where)
      .limit(1);
    if (!row) return null;
    const { orgSuspendedAt, ...rest } = row;
    return { ...asInvite(rest), orgSuspended: Boolean(orgSuspendedAt) };
  }

  async setStatus(orgId: string, id: string, status: InvitationStatus): Promise<void> {
    await this.db.update(invitations).set({ status }).where(and(eq(invitations.organizationId, orgId), eq(invitations.id, id)));
  }

  async cancelPendingFor(orgId: string, email: string): Promise<void> {
    await this.db
      .update(invitations)
      .set({ status: "canceled" })
      .where(and(eq(invitations.organizationId, orgId), eq(invitations.status, "pending"), sql`lower(${invitations.email}) = ${email.trim().toLowerCase()}`));
  }
}
