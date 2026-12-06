import "server-only";
import type { Repositories } from "@/server/repositories";

export class OldLinkService {
  constructor(private readonly repos: Repositories) {}

  findLink(token: string, position: number) {
    return this.repos.emails.findLink(token, position);
  }
}
