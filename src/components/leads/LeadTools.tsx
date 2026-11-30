"use client";

import { useState, type ReactNode } from "react";
import { AddDialog } from "./AddLead";
import { ImportHost } from "./ImportLeads";
import type { LeadSuggestions } from "./LeadFields";
import { LeadToolsContext, type LeadTool } from "./tools-context";

/**
 * Holds the Add and Import pop-ups for the whole Leads page. The buttons can sit anywhere (the empty
 * state, the side column, the narrow-screen toolbar) and the pop-up stays open while the page changes
 * underneath it, e.g. from "Your list is empty" to the list after the first lead is saved.
 */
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
