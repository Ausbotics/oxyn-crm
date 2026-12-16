import type { LeadField } from "@/lib/leads";

export function parseCsv(input: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  let delim = ",";
  {
    const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
    let q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') q = !q;
      else if (!q && (c === "\n" || c === "\r")) break;
      else if (!q && c in counts) counts[c]++;
    }
    if (counts[","] === 0) delim = counts[";"] >= counts["\t"] ? (counts[";"] ? ";" : ",") : "\t";
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let any = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"' && field === "") {
      inQuotes = true;
      any = true;
    } else if (c === delim) {
      row.push(field);
      field = "";
      any = true;
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      if (any || field !== "") {
        row.push(field);
        rows.push(row);
      }
      row = [];
      field = "";
      any = false;
    } else {
      field += c;
      any = true;
    }
  }
  if (any || field !== "") {
    row.push(field);
    rows.push(row);
  }
  while (rows.length && rows[rows.length - 1].every((c) => c.trim() === "")) rows.pop();
  return rows;
}

export type HeaderKind = LeadField | "first" | "last" | null;

const ALIASES: Record<Exclude<HeaderKind, null>, string[]> = {
  email: ["email", "emailaddress", "workemail", "mail", "emailid", "eaddress", "businessemail", "contactemail"],
  name: ["name", "fullname", "contactname", "leadname", "person"],
  first: ["firstname", "first", "givenname", "forename"],
  last: ["lastname", "last", "surname", "familyname"],
  company: ["company", "companyname", "org", "organisation", "organization", "account", "accountname", "employer", "business"],
  title: ["title", "jobtitle", "position", "role", "designation", "jobrole"],
  phone: ["phone", "mobile", "phonenumber", "contactnumber", "telephone", "tel", "mobilenumber", "cell"],
  website: ["website", "url", "domain", "site", "web", "companywebsite"],
  linkedin: ["linkedin", "linkedinurl", "linkedinprofile", "linkedinprofileurl", "personlinkedinurl", "li"],
  city: ["city", "town"],
  country: ["country"],
  industry: ["industry", "sector"],
  source: ["source", "leadsource"],
  tags: ["tags", "tag", "labels", "label"],
  notes: ["notes", "note", "comments", "comment", "description", "remarks"],
};

export function mapHeaders(header: string[]): HeaderKind[] {
  const used = new Set<string>();
  return header.map((h) => {
    const key = h.toLowerCase().replace(/[^a-z0-9]/g, "");
    for (const [kind, names] of Object.entries(ALIASES)) {
      if (names.includes(key) && !used.has(kind)) {
        used.add(kind);
        return kind as HeaderKind;
      }
    }
    return null;
  });
}

export function toCsv(rows: string[][]): string {
  const cell = (v: string) => {
    let s = v ?? "";
    if (/^\s*[=+\-@]|^[\t\r\n]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
