import "server-only";
import type { Repositories } from "@/server/repositories";

/** Old tracked links (/c/<token>/<n>): looks up the address the sender saved. */
export class OldLinkService {
  constructor(private readonly repos: Repositories) {}

  findLink(token: string, position: number) {
    return this.repos.emails.findLink(token, position);
  }
}
