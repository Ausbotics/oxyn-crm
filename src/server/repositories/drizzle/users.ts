import { and, eq, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { authAccounts, emails, users, type NotifyPrefs } from "@/db/schema";
import type {
  UserRecord,
  UserRepository,
  UserSettings,
} from "../contracts/core";

export const userCols = {
  id: users.id,
  email: users.email,
  name: users.name,
  image: users.image,
  platformRole: users.role,
  active: users.active,
  createdAt: users.createdAt,
  onboardedAt: users.onboardedAt,
  lastIp: users.lastIp,
  lastIpAt: users.lastIpAt,
  seenGuides: users.seenGuides,
  notifyPrefs: users.notifyPrefs,
};

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<UserRecord | null> {
    const [row] = await this.db.select(userCols).from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const [row] = await this.db.select(userCols).from(users).where(eq(users.email, email.trim().toLowerCase())).limit(1);
    return row ?? null;
  }

  async emailTaken(email: string, exceptId?: string): Promise<boolean> {
    const where = exceptId ? and(eq(users.email, email), ne(users.id, exceptId)) : eq(users.email, email);
    const [row] = await this.db.select({ id: users.id }).from(users).where(where).limit(1);
    return Boolean(row);
  }

  async updateProfile(id: string, patch: { name?: string; email?: string; image?: string | null }): Promise<boolean> {
    const rows = await this.db.update(users).set({ ...patch, updatedAt: new Date() }).where(eq(users.id, id)).returning({ id: users.id });
    return rows.length > 0;
  }

  async setActive(id: string, active: boolean): Promise<void> {
    await this.db.update(users).set({ active, updatedAt: new Date() }).where(eq(users.id, id));
  }

  async getSettings(id: string): Promise<UserSettings> {
    const [row] = await this.db
      .select({ followUpAuto: users.followUpAuto, followUpDays: users.followUpDays, followUpIf: users.followUpIf, dailyGoal: users.dailyGoal })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ?? { followUpAuto: true, followUpDays: 3, followUpIf: "not_opened", dailyGoal: 3 };
  }

  async updateSettings(id: string, patch: Partial<UserSettings>): Promise<void> {
    await this.db.update(users).set(patch).where(eq(users.id, id));
  }

  async markOnboarded(id: string): Promise<void> {
    await this.db.update(users).set({ onboardedAt: sql`coalesce(${users.onboardedAt}, now())` }).where(eq(users.id, id));
  }

  async markGuideSeen(id: string, key: string): Promise<void> {
    await this.db
      .update(users)
      .set({ seenGuides: sql`case when ${key} = any(${users.seenGuides}) then ${users.seenGuides} else array_append(${users.seenGuides}, ${key}) end` })
      .where(eq(users.id, id));
  }

  async resetGuides(id: string): Promise<void> {
    await this.db.update(users).set({ seenGuides: sql`'{}'::text[]` }).where(eq(users.id, id));
  }

  async setNotifyPrefs(id: string, prefs: NotifyPrefs): Promise<void> {
    await this.db.update(users).set({ notifyPrefs: prefs }).where(eq(users.id, id));
  }

  async hasPassword(email: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: authAccounts.id })
      .from(authAccounts)
      .innerJoin(users, eq(users.id, authAccounts.userId))
      .where(and(eq(users.email, email.trim().toLowerCase()), eq(authAccounts.providerId, "credential")))
      .limit(1);
    return Boolean(row);
  }

  async credentialHash(id: string): Promise<string | null> {
    const [row] = await this.db
      .select({ password: authAccounts.password })
      .from(authAccounts)
      .where(and(eq(authAccounts.userId, id), eq(authAccounts.providerId, "credential")))
      .limit(1);
    return row?.password ?? null;
  }

  async setCredentialHash(id: string, hash: string): Promise<void> {
    const updated = await this.db
      .update(authAccounts)
      .set({ password: hash, updatedAt: new Date() })
      .where(and(eq(authAccounts.userId, id), eq(authAccounts.providerId, "credential")))
      .returning({ id: authAccounts.id });
    if (!updated.length) {
      await this.db.insert(authAccounts).values({ id: crypto.randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
    }
  }
}
