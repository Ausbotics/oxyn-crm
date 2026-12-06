"use client";

import { useState, type ReactNode } from "react";
import { AddDialog } from "./AddLead";
import { ImportHost } from "./ImportLeads";
import type { LeadSuggestions } from "./LeadFields";
import { LeadToolsContext, type LeadTool } from "./tools-context";

export function LeadToolsProvider({ suggestions, children }: { suggestions?: LeadSuggestions; children: ReactNode }) {
  const [which, setWhich] = useState<LeadTool | null>(null);
  return (
    <LeadToolsContext.Provider value={{ open: setWhich }}>
      {children}
      {which === "add" && <AddDialog suggestions={suggestions} onClose={() => setWhich(null)} />}
      <ImportHost open={which === "import"} onClose={() => setWhich(null)} />
    </LeadToolsContext.Provider>
  );
}
