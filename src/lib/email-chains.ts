/**
 * Groups emails into chains by following each one to the email it follows on from. A chain starts at an email
 * with nothing before it in the list (an initiate, or one whose earlier email isn't listed). Each chain is in
 * step order; the newest chain comes first.
 */
export function chainsFrom<T extends { id: string; followsOn: string | null; step: number; createdAt: Date }>(emails: T[]): T[][] {
  const byId = new Map(emails.map((e) => [e.id, e]));
  const next = new Map<string, T[]>();
  for (const e of emails) {
    if (e.followsOn && byId.has(e.followsOn)) next.set(e.followsOn, [...(next.get(e.followsOn) ?? []), e]);
  }
  const chains: T[][] = [];
  for (const root of emails.filter((e) => !e.followsOn || !byId.has(e.followsOn))) {
    const chain: T[] = [];
    const queue = [root];
    while (queue.length) {
      const e = queue.shift()!;
      chain.push(e);
      queue.push(...(next.get(e.id) ?? []));
    }
    chains.push(chain.sort((a, b) => a.step - b.step || a.createdAt.getTime() - b.createdAt.getTime()));
  }
  const latest = (c: T[]) => Math.max(...c.map((e) => e.createdAt.getTime()));
  return chains.sort((a, b) => latest(b) - latest(a));
}
