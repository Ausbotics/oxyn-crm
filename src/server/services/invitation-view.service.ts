import "server-only";
import type { Repositories } from "@/server/repositories";

/** What the public invite page needs to read: the invitation and how the invited email can sign in. */
export class InvitationViewService {
  constructor(private readonly repos: Repositories) {}

  findDetail(token: string) {
    return this.repos.invitations.findDetail(token);
  }

  /** How the invited person gets in: sign in, set a first password (moved over from the old sign-in), or create an account. */
  async joinMode(email: string): Promise<"signin" | "setpassword" | "signup"> {
    if (await this.repos.users.hasPassword(email)) return "signin";
    return (await this.repos.users.findByEmail(email)) ? "setpassword" : "signup";
  }
}
