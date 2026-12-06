import "server-only";
import type { NotifyPrefs } from "@/domain/types";
import type { Repositories } from "@/server/repositories";

export class UserSettingsService {
  constructor(private readonly repos: Repositories) {}

  findUser(userId: string) {
    return this.repos.users.findById(userId);
  }

  getPrefs(userId: string) {
    return this.repos.users.getSettings(userId);
  }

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

  async saveSettings(userId: string, name: string, prefs: Parameters<Repositories["users"]["updateSettings"]>[1]) {
    await this.repos.users.updateProfile(userId, { name });
    await this.repos.users.updateSettings(userId, prefs);
  }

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
