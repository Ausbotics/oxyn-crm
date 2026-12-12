import "server-only";
import type { Repositories } from "@/server/repositories";

export class InvitationViewService {
  constructor(private readonly repos: Repositories) {}

  findDetail(token: string) {
    return this.repos.invitations.findDetail(token);
  }

  async joinMode(email: string): Promise<"signin" | "needlink" | "signup"> {
    if (await this.repos.users.hasPassword(email)) return "signin";
    // A passwordless account must get a reset link; the invite link must never set its password.
    return (await this.repos.users.findByEmail(email)) ? "needlink" : "signup";
  }
}
