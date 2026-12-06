export const BRAND = "OxynCRM";
export const WORDMARK = "OxynCRM";

export const NAV_LINKS = [
  { href: "#leads", label: "The lead list" },
  { href: "#follow-ups", label: "Follow-ups" },
  { href: "#league", label: "The league" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "Questions" },
] as const;

export const LADDER = [
  { level: 1, name: "Bronze" },
  { level: 4, name: "Silver" },
  { level: 7, name: "Gold" },
  { level: 10, name: "Crystal" },
  { level: 13, name: "Master" },
  { level: 16, name: "Champion" },
  { level: 19, name: "Titan" },
  { level: 20, name: "Legend" },
] as const;

export const FAQ = [
  {
    q: "Does OxynCRM send emails for me?",
    a: "No. You write and send every email from your own Gmail. OxynCRM keeps the lead list, the follow-up reminders and the score.",
  },
  {
    q: "How does it know I sent an email?",
    a: "You tell it. Pick a lead, write to them from Gmail, then come back and press I've sent it. That marks the lead as contacted and earns your point.",
  },
  {
    q: "What stops two of us emailing the same lead?",
    a: "When you press Email on a lead, it is held for you for 2 days. Once you mark your email as sent, the lead is contacted and locked. Only an admin can unlock it.",
  },
  {
    q: "Can I bring in the leads I already have?",
    a: "Yes. Add leads one at a time, or bring in a whole list as a CSV file saved from Google Sheets or Excel.",
  },
  {
    q: "Where do follow-up reminders show up?",
    a: "On your home page on the day they come due. If your organization connects Slack, the whole team's list also arrives in your channel each morning.",
  },
  {
    q: "Can my teammates see my emails?",
    a: "Members see their own emails and follow-ups. Admins and the owner can see everyone's. Nothing from one organization is ever visible in another.",
  },
  {
    q: "What happens when the free trial ends?",
    a: "Your organization moves to the Free plan unless you've picked Team or Business. Nothing is deleted: your leads, emails and league stay, and the paid features come back the moment you choose a plan.",
  },
  {
    q: "How do I add more people than my plan includes?",
    a: "An owner or admin adds extra people on the Billing page, for $2 a month each on Team or Business. Only people who have joined count, not invites that haven't been accepted yet.",
  },
  {
    q: "Can I belong to more than one organization?",
    a: "Yes. One account can be a member of several organizations, and each one keeps its own emails, leads and leaderboard.",
  },
  {
    q: "Is anyone above an organization's owner?",
    a: "One person: the platform administrator, who looks after organizations and accounts for the whole platform. Owners, admins and members only ever see their own organization.",
  },
] as const;
