"use client";

import { createContext, useContext } from "react";

export type LeadTool = "add" | "import";

/** Set by LeadToolsProvider: the Add and Import buttons inside it open the provider's pop-ups. */
export const LeadToolsContext = createContext<{ open: (tool: LeadTool | null) => void } | null>(null);

/** The provider's opener, or null outside one (the button then keeps its own pop-up). */
export function useLeadTools() {
  return useContext(LeadToolsContext);
}
