"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/** Asks before doing something. Mount it to open it. Focus starts on Cancel, so a stray Enter changes nothing. */
export function ConfirmModal({ title, children, confirmLabel, onConfirm, onCancel }: { title: string; children: ReactNode; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
    cancel.current?.focus();
  }, []);
  return (
    <dialog ref={ref} className="modal modal-confirm" role="alertdialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={onCancel}>
      <div className="modal-form">
        <header className="modal-head">
          <div className="modal-titles">
            <h2 id={`${id}-title`}>{title}</h2>
          </div>
        </header>
        <div className="modal-body" id={`${id}-body`}>
          {children}
        </div>
        <footer className="modal-foot">
          <button ref={cancel} type="button" className="a-btn a-btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="a-btn" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
