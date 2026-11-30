# Page guides (tours)

Every app page has a short first-visit overview (starts by itself once, then never again) and task guides under the
**Guide** button. Built with driver.js. Engine: `src/components/tour/usePageTour.ts`, button: `src/components/tour/GuideButton.tsx`,
page wiring: `src/components/tour/PageGuides.tsx` (one small client component per page). Words live in `src/lib/tours/<page>.ts`,
one exported function per guide, each taking the flags the page already works out. "Seen" is saved in `users.seen_guides`
(keys in `src/lib/tours/keys.ts`, read on the server with `seenGuide()` in `src/lib/tours/seen.ts`). Settings, Help & guides,
"Show page guides again" resets it (`showGuidesAgain` in `src/app/settings-actions.ts`; the duplicate `resetGuides` was removed from `guide-actions.ts`).

Anchors are `data-tour="..."` attributes on existing elements. Where a page shows a phone and a desktop version of the same
thing, the two have different anchors (for example `leads-tools` and `leads-tools-m`); the one that is not on screen is skipped.
Steps with `prepare` open or switch something first (`src/lib/tours/helpers.ts`, and the Team and Settings tabs). Nothing is ever submitted,
saved or deleted by a guide. Pop-ups a guide opens are left open at the end of that step and closed again by the next
step that needs the page (Cancel always saves nothing).

When a flow changes, update the tour file in the table.

| Page | Overview key | Task guides (under Guide) | Tours file |
| --- | --- | --- | --- |
| `/` Home | `home` | Log your first email; Follow up on an email; Find an email; See a teammate's results (admin) | `src/lib/tours/home.ts` |
| `/emails/[id]` | `email-detail` | Send this email (not sent); Follow up on this email (sender, sent); Share these results; Mark as not sent or delete | `src/lib/tours/email.ts` |
| `/leads` | `leads` | Add a lead; Import leads from a CSV; Email a lead; Find the right leads; Share a lead; Unlock, export or delete leads (admin) | `src/lib/tours/leads.ts` |
| `/insights` | `insights` | Read the numbers; Look at a teammate or everyone (admin); Share this report | `src/lib/tours/insights.ts` |
| `/leaderboard` | `leaderboard` | Climb the leaderboard; Share the leaderboard | `src/lib/tours/leaderboard.ts` |
| `/profile` | `profile` | Level up | `src/lib/tours/profile.ts` |
| `/shares` | `shares` | Stop sharing something (Shared by me tab) | `src/lib/tours/shares.ts` |
| `/notifications` | `notifications` | Catch up on what is new; Turn notifications on or off | `src/lib/tours/notifications.ts` |
| `/settings` | `settings` | Turn notifications on or off; Set follow-up reminders and a daily goal; Light or dark; Show page guides again | `src/lib/tours/settings.ts` |
| `/team` (owner, admin) | `team` | Invite a teammate; Change someone's role; Make a password reset link; Pause or remove someone; Connect Slack; Set the name and time zone; Read the activity log | `src/lib/tours/team.ts` |
| `/admin` (platform admin) | `admin` | Overview auto-starts. `/admin/organizations` and `/admin/users` have a Guide button (one tour each, never auto-start) | `src/lib/tours/admin.ts` |

Not covered: `/admin/activity` (a read-only list), `/graphics` (internal), sign-in, invite, share and landing pages.

## Authorization

Steps and guides are filtered with the page's own values: `user.role === "admin"` (team admin or owner), `orgRole === "owner"`,
whether the email is the viewer's own and whether it is read-only (shared with them), and the page's own "empty" state.
Members never see the Team page (it redirects) and get no admin steps on Leads, Home or Insights. A tour never replaces the server's own checks.

## Coverage

Legend: O = page overview, T = task guide, C = contextual help (tooltip `data-tip`, visible text, or hint).

### Home

| Feature | Who | Guide location |
| --- | --- | --- |
| Log an email button and form (new / follow-up, address, notes, points preview, save) | everyone, own results | O "Log an email"; T "Log your first email" |
| Email list, status, points | everyone | O "Your emails"; T "Find an email" |
| Filter tabs and search | everyone with emails | O "Find an email"; T "Find an email" |
| Stats tiles | everyone | O "Your numbers" |
| Follow-ups due: Follow up, Snooze, Done | own results | O "Follow-ups due"; T "Follow up on an email"; C tooltips on Snooze and Done |
| Team race, goals, streak, prizes | own results | O "The team race", "Goals and prizes" |
| Teammate switcher | admin, owner | O "Look at a teammate's results"; T "See a teammate's results" |
| Empty state | everyone | O "Your emails" (empty wording) |

### Email page

| Feature | Who | Guide location |
| --- | --- | --- |
| Send it from Gmail, "I've sent it" | sender, admin (not read-only) | O "Two steps to send it"; T "Send this email" |
| Points and sent date | everyone who can see it | O |
| Follow-up reminder, Change, Snooze, Done, Write follow-up | sender, sent | O "Follow up"; T "Follow up on this email"; C tooltip on disabled Set reminder |
| Follow-up chain | when it has follow-ups | T "Follow up on this email" |
| Share (link, teammate, stop) | not read-only | O "Share the results"; T "Share these results" |
| Notes | not read-only | C (card headings say what they are) |
| Mark as not sent, Delete | not read-only | T "Mark as not sent or delete"; C tooltips |

### Leads

| Feature | Who | Guide location |
| --- | --- | --- |
| Add lead, Save and add another | everyone | O "Add leads"; T "Add a lead" |
| Import CSV, sample file, result | everyone | O "Add leads"; T "Import leads from a CSV" |
| Tabs, search, filters (side and phone) | everyone | O; T "Find the right leads" |
| Email button, hold (2 days), Finish draft, lock states | everyone | O "Press Email to claim a lead"; T "Email a lead" |
| Share, edit | everyone | O "Share or edit"; T "Share a lead"; C tooltip on the pencil |
| Unlock, Export CSV, Delete all | admin, owner | O; T "Unlock, export or delete leads"; C tooltips |
| Empty list | everyone | O "Start your list"; T Add and Import |

### Insights

| Feature | Who | Guide location |
| --- | --- | --- |
| Whose numbers (teammate, Everyone) | admin, owner, with teammates | O; T "Look at a teammate or everyone" |
| Numbers (sent, to leads, follow-ups), daily bars, when you send | everyone | O; T "Read the numbers" |
| Person by person | admin, owner, "Everyone" chosen | O |
| Share this report | everyone | O; T "Share this report" |
| Empty state | everyone | O |

### Leaderboard, Profile, Shared, Notifications

| Page | Feature | Guide location |
| --- | --- | --- |
| Leaderboard | Race period, ranking, leaders, race chart, how points work, your next move, share | O; T "Climb the leaderboard", "Share the leaderboard" |
| Profile | Level, totals, prizes, stamps | O; T "Level up"; C stamp tooltips already on the page |
| Shared | Two tabs, list, copy link, stop sharing | O; T "Stop sharing something"; C tooltips |
| Notifications | Filters, list, mark read, delete, mark all | O; T "Catch up on what is new"; C tooltips; T "Turn notifications on or off" points to Settings |

### Settings

| Feature | Guide location |
| --- | --- |
| Details, password | O |
| Notification switches | O; T "Turn notifications on or off" |
| Follow-up reminders and daily goal | O; T "Set follow-up reminders and a daily goal" |
| Light or dark | O; T "Light or dark" |
| Show page guides again | O; T "Show page guides again" |
| Leave the organization | not toured on purpose (a destructive action; its card explains itself) |

### Team (owner, admin)

| Feature | Who | Guide location |
| --- | --- | --- |
| Tabs, team stats | admin, owner | O |
| Role box, fixed roles, last owner | admin (members only), owner (everyone) | O "Roles"; T "Change someone's role"; C tooltip on a fixed role |
| Invite form, link, waiting list (Show link, New link, Cancel) | admin, owner (only an owner can invite an owner) | O; T "Invite a teammate"; C tooltips |
| Password reset link | admin (members), owner | T "Make a password reset link" |
| Pause, Turn on, Remove, Edit | as above | T "Pause or remove someone"; C tooltips |
| Organization name, time zone | admin, owner | T "Set the name and time zone" |
| Slack link, test message, send today's list | admin, owner | O; T "Connect Slack" |
| Delete the organization | owner | not toured on purpose (destructive; its card explains itself) |
| Activity log | admin, owner | O; T "Read the activity log" |

### Admin console

| Feature | Guide location |
| --- | --- |
| Section tabs, totals, newest organizations and sign-ups | O |
| Organizations: search, Pause, Open as owner, Delete | Guide on `/admin/organizations`; C tooltips |
| People: search, Block, View as, Reset link, Delete | Guide on `/admin/users`; C tooltips |

## Known limits

- "Turn notifications on or off" on the Notifications page is a single note that points to Settings (a guide cannot cross to another page).
- A guide step whose target is not on the page right now (for example Unlock when no lead is locked) shows as a centred note
  when the step opens a pop-up first, and is skipped otherwise.
- The Add lead, Import and Log an email pop-ups use the browser's top layer; driver.js 1.14 draws the guide inside the open pop-up, so a step
  that has no target must not be shown while a pop-up is open (the Log guide closes it on its last step).
