import { ConfirmModal } from "@/components/ConfirmModal";
import type { Todo } from "./notes";

export type ChangeKind = "done" | "undone" | "archive" | "restore";
/** A change an owner or admin is about to make to someone else's todo. */
export type Asking = { kind: ChangeKind; todo: Todo; name: string; run: () => void };

const COPY: Record<ChangeKind, { title: (name: string) => string; body: string; yes: string }> = {
  done: { title: (n) => `Mark ${n}'s todo as done?`, body: "It will stop appearing in their reminder emails.", yes: "Mark as done" },
  undone: { title: (n) => `Mark ${n}'s todo as not done?`, body: "It will count as still to do, and be in their reminder emails if they have those on.", yes: "Mark as not done" },
  archive: { title: (n) => `Archive ${n}'s todo?`, body: "It will come off the board. It isn't deleted, and can be restored.", yes: "Archive" },
  restore: { title: (n) => `Restore ${n}'s todo?`, body: "It will go back on the board.", yes: "Restore" },
};

export function ConfirmChange({ asking, onClose }: { asking: Asking; onClose: () => void }) {
  const copy = COPY[asking.kind];
  return (
    <ConfirmModal
      title={copy.title(asking.name)}
      confirmLabel={copy.yes}
      onCancel={onClose}
      onConfirm={() => {
        onClose();
        asking.run();
      }}
    >
      <p className="td-quote">{asking.todo.title}</p>
      <p className="muted">{copy.body} They won&apos;t be told.</p>
    </ConfirmModal>
  );
}
