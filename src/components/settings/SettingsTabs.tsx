"use client";

import { useEffect, useState, type ReactNode } from "react";

export type SettingsTab = { id: string; label: string; node: ReactNode };

/** Old links like /account#settings land on the follow-ups tab. */
const ALIAS: Record<string, string> = { settings: "follow-ups" };

/** The Settings sections as tabs. The sections are drawn on the server and only shown or hidden here. */
export function SettingsTabs({ tabs }: { tabs: SettingsTab[] }) {
  const [active, setActive] = useState(tabs[0].id);

  useEffect(() => {
    const read = () => {
      const raw = window.location.hash.slice(1);
      const id = ALIAS[raw] ?? raw;
      if (tabs.some((t) => t.id === id)) setActive(id);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [tabs]);

  const pick = (id: string) => {
    setActive(id);
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <div className="stg">
      <div className="stg-tabs" role="tablist" aria-label="Settings sections" data-tour="settings-tabs">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" data-tour={`settings-tab-${t.id}`} id={`tab-${t.id}`} aria-selected={active === t.id} aria-controls={`panel-${t.id}`} className="stg-tab" onClick={() => pick(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="stg-body">
        {tabs.map((t) => (
          <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={active !== t.id} data-tour={`settings-${t.id}`}>
            {t.node}
          </div>
        ))}
      </div>
    </div>
  );
}
