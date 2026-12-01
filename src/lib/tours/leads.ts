import type { TourStep } from "@/components/tour/types";
import { LEAD_HOLD_DAYS } from "@/lib/leads";
import { closeDialogs } from "./helpers";

export type LeadsFlags = {
  /** Owner or admin: can export, delete and unlock. */
  admin: boolean;
  /** The organization has no leads yet (the start-here card shows instead of the list). */
  fresh: boolean;
};

/** Opens or closes the Add and Import pop-ups through the page's own tools. */
export type LeadTools = { open: (tool: "add" | "import" | null) => void } | null;

export function leadsOverview(f: LeadsFlags): TourStep[] {
  const steps: TourStep[] = [
    {
      anchor: "leads-hero",
      title: "The team's lead list",
      description: `One shared list of people your team wants to email. Pick one and press <b>Email</b>, and it is yours for ${LEAD_HOLD_DAYS} days so nobody else writes to the same person.`,
      side: "bottom",
    },
  ];
  if (f.fresh) {
    steps.push({
      anchor: "leads-start",
      title: "Start your list",
      description: "The list is empty. <b>Add a lead</b> types one person in. <b>Import a CSV</b> brings in a whole spreadsheet at once. Open the Guide menu for step-by-step help with either.",
      side: "top",
    });
    return steps;
  }
  steps.push(
    {
      anchor: "leads-tools",
      title: "Add leads",
      description: "<b>Add lead</b> types one person in. The <b>⋯</b> menu has <b>Import CSV</b> to add many at once, plus the guides.",
      side: "bottom",
    },
    {
      anchor: "leads-tools-m",
      title: "Add leads",
      description: "<b>Add lead</b> types one person in. <b>Import CSV</b> adds many at once from a spreadsheet saved as CSV.",
      side: "bottom",
    },
    { anchor: "leads-tabs", title: "Show the leads you need", description: "<b>Open</b> leads are free to email. <b>Held</b> are being written to by someone. <b>Contacted</b> have had an email sent. <b>Mine</b> are the ones you picked.", side: "bottom" },
    { anchor: "leads-search", title: "Search", description: "Type a name, an email address or a company, then press Enter.", side: "bottom" },
    { anchor: "leads-filters", title: "Narrow it down", description: "Filter by company, industry, country, source, tag, or who emailed or added the lead. The filters you pick show as small tags. Press one to remove it.", side: "left" },
    { anchor: "leads-filters-m", title: "Narrow it down", description: "Open <b>Filters</b> to narrow the list by company, industry, country, source, tag, or who emailed or added the lead.", side: "bottom" },
    {
      anchor: "leads-email",
      title: "Press Email to claim a lead",
      description: `This opens the Log an email form for that person. Once you save, the lead is <b>held</b> for you for ${LEAD_HOLD_DAYS} days. If you do not send the email in that time, it becomes free again. When you mark it sent, the lead is <b>contacted</b> and locked.`,
      side: "left",
    },
    { anchor: "leads-row-tools", title: "Share or edit", description: "<b>Share</b> sends a lead to a teammate. The pencil changes the lead's details. The email address can only change while the lead is still open.", side: "left" },
  );
  if (f.admin) {
    steps.push(
      { anchor: "leads-unlock", title: "Unlock a lead (admins)", description: "A contacted or held lead is locked for everyone else. As an admin you can press <b>Unlock</b> to free it, for example if the person left. Press twice to confirm.", side: "left" },
      { anchor: "leads-admin", title: "Export and delete (admins)", description: "<b>Export CSV</b> saves the list, or just what the filters show. <b>Delete all</b> removes every lead that matches, so check the filters first. It asks you to confirm.", side: "left" },
      { anchor: "leads-admin-m", title: "Export and delete (admins)", description: "<b>Export CSV</b> saves the list. <b>Delete all</b> removes every lead that matches the filters and asks you to confirm.", side: "bottom" },
    );
  }
  return steps;
}

/** Task: add one lead by hand. */
export function addLeadGuide(tools: LeadTools, f: LeadsFlags): TourStep[] {
  const open = () => tools?.open("add");
  return [
    f.fresh
      ? { anchor: "leads-start", title: "Press Add a lead", description: "It opens a short form for one person.", side: "top", prepare: () => (closeDialogs(), tools?.open(null)) }
      : { anchor: "leads-tools", title: "Press Add lead", description: "It opens a short form for one person.", side: "bottom", prepare: () => (closeDialogs(), tools?.open(null)) },
    { anchor: "lead-add-fields", title: "Fill in what you know", description: "Only the <b>Email</b> is needed. Name, company, website, source and tags help your team choose who to write to. Earlier answers are suggested so everyone spells things the same way.", side: "right", prepare: open },
    { anchor: "lead-add-another", title: "Adding several?", description: "<b>Save and add another</b> saves this one and clears the form, keeping the source and tags so a batch from the same place is quick.", side: "left", prepare: open },
    { anchor: "modal-foot", title: "Save the lead", description: "Press <b>Add lead</b> to save. The lead joins the shared list as open. <b>Cancel</b> saves nothing.", side: "top", prepare: open },
  ];
}

/** Task: import many leads from a CSV. */
export function importLeadsGuide(tools: LeadTools, f: LeadsFlags): TourStep[] {
  const open = () => tools?.open("import");
  return [
    f.fresh
      ? { anchor: "leads-start", title: "Press Import a CSV", description: "A CSV is a plain spreadsheet file. In Google Sheets or Excel choose File, then Download or Save as, then CSV.", side: "top", prepare: () => (closeDialogs(), tools?.open(null)) }
      : { anchor: "leads-tools", title: "Open ⋯, then Import CSV", description: "A CSV is a plain spreadsheet file. In Google Sheets or Excel choose File, then Download or Save as, then CSV.", side: "left", prepare: () => (closeDialogs(), tools?.open(null)) },
    { anchor: "lead-import-sample", title: "Not sure how it should look?", description: "<b>Download a sample file</b> gives you a small CSV with every column we understand. You need an <b>Email</b> column. Name, company, job title, phone, website, city, country, industry, source, tags and notes are optional.", side: "bottom", prepare: open },
    { anchor: "lead-import-file", title: "Choose your file", description: "Press the file box and pick your CSV. Anything in a column we do not know is ignored.", side: "bottom", prepare: open },
    { anchor: "modal-foot", title: "Import", description: "Press <b>Import</b>. You then see how many leads were added, how many were skipped because the address was already on your list, and any rows skipped because the email did not look right. <b>Cancel</b> adds nothing.", side: "top", prepare: open },
  ];
}

/** Task: claim a lead and email it. */
export function emailLeadGuide(): TourStep[] {
  return [
    { anchor: "leads-search", title: "Find someone to write to", description: "Search, or use the tabs and filters. Leads that are free to email are in the <b>Open</b> tab.", side: "bottom", prepare: closeDialogs },
    { anchor: "leads-email", title: "Press Email", description: `The Log an email form opens with the person filled in. Saving it holds the lead for you for ${LEAD_HOLD_DAYS} days and nobody else can email them.`, side: "left" },
    { anchor: "leads-finish", title: "Finish a draft later", description: "If you logged an email but have not sent it yet, <b>Finish draft</b> takes you back to that email's page to mark it sent.", side: "left" },
    { anchor: "leads-held-lock", title: "A lock means someone else has it", description: `When a teammate is writing to a lead you see their name and when it frees up. It frees automatically if they do not send within ${LEAD_HOLD_DAYS} days.`, side: "left" },
  ];
}

/** Task: find the right leads. */
export function findLeadsGuide(f: LeadsFlags): TourStep[] {
  return [
    { anchor: "leads-tabs", title: "Start with a tab", description: "<b>All</b>, <b>Open</b>, <b>Held</b>, <b>Contacted</b> or <b>Mine</b>. The totals above the tabs show how many are in each.", side: "bottom", prepare: closeDialogs },
    { anchor: "leads-search", title: "Search", description: "Looks through names, email addresses and companies.", side: "bottom" },
    { anchor: f.fresh ? "leads-start" : "leads-filters", title: "Add filters", description: "Choose a company, country, industry, source, tag, or a teammate. Several filters work together. Press the small x on a chip to remove one, or <b>Clear all</b>.", side: "left" },
    { anchor: "leads-filters-m", title: "Add filters", description: "Open <b>Filters</b> and choose from the lists. Several filters work together.", side: "bottom" },
  ];
}

/** Task (admins): unlock, export, delete. */
export function leadsAdminGuide(): TourStep[] {
  return [
    { anchor: "leads-unlock", title: "Unlock a lead", description: "Contacted leads stay locked so nobody emails the same person twice. <b>Unlock</b> makes one open again. You press it twice to confirm.", side: "left", prepare: closeDialogs },
    { anchor: "leads-admin", title: "Export", description: "<b>Export CSV</b> downloads the list. With filters on it downloads only what matches.", side: "left" },
    { anchor: "leads-admin-m", title: "Export", description: "<b>Export CSV</b> downloads the list. With filters on it downloads only what matches.", side: "bottom" },
    { anchor: "leads-admin", title: "Delete with care", description: "<b>Delete all</b> (or <b>Delete these</b> when filters are on) removes every matching lead, so check the filters first. It asks you to press again before it does anything.", side: "left" },
    { anchor: "leads-admin-m", title: "Delete with care", description: "<b>Delete all</b> (or <b>Delete these</b> when filters are on) removes every matching lead, so check the filters first. It asks you to press again before it does anything.", side: "bottom" },
  ];
}

/** Task: share a lead. */
export function shareLeadGuide(): TourStep[] {
  return [
    { anchor: "leads-row-tools", title: "Share a lead", description: "<b>Share</b> on a lead's line sends it to a teammate, who finds it under <b>Shared</b>, then <b>Shared with me</b>. The pencil next to it edits the lead.", side: "left", prepare: closeDialogs },
  ];
}
