"use client";

import { createContext, useContext } from "react";

export type LeadTool = "add" | "import";

export const LeadToolsContext = createContext<{ open: (tool: LeadTool | null) => void } | null>(null);

export function useLeadTools() {
  return useContext(LeadToolsContext);
}
