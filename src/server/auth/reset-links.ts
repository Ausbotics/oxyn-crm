import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { ResetLinkRepository } from "@/server/repositories/contracts/auth";

type Box = { url: string | null; done: (() => void) | null };

const g = globalThis as unknown as {
  __oxynResetStore?: AsyncLocalStorage<Box>;
};
const store = (g.__oxynResetStore ??= new AsyncLocalStorage<Box>());

export async function captureResetLink(
  run: () => Promise<unknown>,
): Promise<string | null> {
  const box: Box = { url: null, done: null };
  const arrived = new Promise<void>((resolve) => {
    box.done = resolve;
  });
  await store.run(box, run);
  if (!box.url)
    await Promise.race([arrived, new Promise((r) => setTimeout(r, 3000))]);
  return box.url;
}

export async function deliverResetLink({ url }: { url: string }) {
  const box = store.getStore();
  if (box) {
    box.url = url;
    box.done?.();
  }
}

export async function dropResetLinks(
  resetLinks: ResetLinkRepository,
  userId: string,
): Promise<void> {
  await resetLinks.dropForUser(userId);
}
