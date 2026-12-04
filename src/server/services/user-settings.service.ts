import "server-only";
import type { NotifyPrefs } from "@/domain/types";
import type { Repositories } from "@/server/repositories";

/** A person's own settings: profile, reminder choices, notice switches and page-guide state. Always acts on the given user id only. */
export class UserSettingsService {
  constructor(private readonly repos: Repositories) {}

  /** The user row (or null). */
  findUser(userId: string) {
    return this.repos.users.findById(userId);
  }

  /** The follow-up and daily-goal preferences. */
  getPrefs(userId: string) {
    return this.repos.users.getSettings(userId);
  }

  /** Has this person seen (finished or closed) the overview for this guide key? */
  async hasSeenGuide(userId: string, key: string): Promise<boolean> {
    const user = await this.repos.users.findById(userId);
    return Boolean(user?.seenGuides?.includes(key));
  }

  markGuideSeen(userId: string, key: string) {
    return this.repos.users.markGuideSeen(userId, key);
  }

  resetGuides(userId: string) {
    return this.repos.users.resetGuides(userId);
  }

  /** Name plus follow-up and goal settings in two writes, as the settings form does. */
  async saveSettings(userId: string, name: string, prefs: Parameters<Repositories["users"]["updateSettings"]>[1]) {
    await this.repos.users.updateProfile(userId, { name });
    await this.repos.users.updateSettings(userId, prefs);
  }

  /** The same writes as saveSettings, then marks the person as onboarded. */
  async completeOnboarding(userId: string, name: string, prefs: Parameters<Repositories["users"]["updateSettings"]>[1]) {
    await this.saveSettings(userId, name, prefs);
    await this.repos.users.markOnboarded(userId);
  }

  emailTaken(email: string, exceptUserId: string) {
    return this.repos.users.emailTaken(email, exceptUserId);
  }

  updateProfile(userId: string, patch: { name: string; email?: string }) {
    return this.repos.users.updateProfile(userId, patch);
  }

  setNotifyPrefs(userId: string, prefs: NotifyPrefs) {
    return this.repos.users.setNotifyPrefs(userId, prefs);
  }
}
