import "server-only";
import type { Repositories } from "@/server/repositories";

export class InvitationViewService {
  constructor(private readonly repos: Repositories) {}

  findDetail(token: string) {
    return this.repos.invitations.findDetail(token);
  }

  async joinMode(email: string): Promise<"signin" | "setpassword" | "signup"> {
    if (await this.repos.users.hasPassword(email)) return "signin";
    return (await this.repos.users.findByEmail(email)) ? "setpassword" : "signup";
  }
}
