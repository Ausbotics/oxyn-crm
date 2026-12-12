"use client";

import { useActionState, useEffect, useState } from "react";
import { createCampaign, type CampaignFormState } from "@/app/campaign-actions";
import { FormModal } from "@/components/FormModal";
import { CampaignFields } from "./CampaignForm";

export function NewCampaign() {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);
  const [state, action] = useActionState<CampaignFormState, FormData>(createCampaign, {});
  const [seen, setSeen] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (state.saved && state.saved !== seen) {
      setSeen(state.saved);
      setOpen(false);
    }
  }, [state.saved, seen]);

  return (
    <>
      <button
        type="button"
        className="a-btn a-btn-sm"
        onClick={() => {
          setOpened((n) => n + 1);
          setOpen(true);
        }}
      >
        New campaign
      </button>
      <FormModal
        key={opened}
        open={open}
        onClose={() => setOpen(false)}
        title="New campaign"
        description="Set team targets over a date range."
        action={action}
        submitLabel="Start campaign"
        pendingText="Saving…"
        error={state.error}
      >
        <div className="tpl-form">
          <CampaignFields />
        </div>
      </FormModal>
    </>
  );
}
