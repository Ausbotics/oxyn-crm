# Shared brief for every agent

OxynCRM (this repo, branch `feat/multi-tenant-platform`) is a Next.js 15 / React 19 app. People **log** the
emails they send from their own Gmail ("Log an email", then "I've sent it"). Nothing about the recipient is
recorded: no tracking picture, no tracked links, no open or click counting. Old `/c/...` links in emails sent
earlier only forward to their saved address and record nothing. The app never sends email. It has a lead list, follow-up reminders, Slack morning list, and Duolingo-style
gamification (points, levels, leagues, streaks, celebrations).

We are turning it into a **multi-tenant platform**:

- **Organizations** (tenants). Every email and lead belongs to an organization (`org_id`). Nothing from one
  organization may ever be visible in another. A person can belong to several organizations.
- **Roles.** Platform: `users.role` = `superadmin` (the "super super admin", from `SUPERADMIN_EMAIL` /
  `SUPERADMIN_PASSWORD`) or `user`. Organization: `members.role` = `owner` (the org's super admin, who signed
  the org up), `admin`, `member`.
- **Better Auth** for sign-in (`src/server/auth/auth.ts`, endpoints at `/api/auth/*`, browser client at
  `src/lib/client/auth-client.ts`), with the `organization` and `admin` plugins. Passwords are bcrypt.
- **Repository layer** (SOLID). Storage contracts in `src/server/repositories/contracts/*.ts`, Postgres/Drizzle
  implementations in `src/server/repositories/drizzle/*.ts`, wired in `src/server/repositories/index.ts`
  (`getRepositories()`). Business rules in services, `src/server/services/*.service.ts`, which receive the
  repositories in their constructor: `const leads = await service(LeadService)` (`src/server/services/base.ts`).
- **Local Postgres** database `openrate_dev`. Never connect to any other database. Never touch `.env.local`.

## Architecture rules (follow them exactly)

1. **Pages and server actions never import `@/db` or `drizzle-orm`.** They call services (or, for simple reads,
   repositories). Only files in `src/server/repositories/drizzle/` touch the database. If you move a query out
   of a page, it goes into the repository for that domain.
2. **Every tenant read/write is scoped by organization.** Repository methods for tenant data take `orgId` and
   include it in the `WHERE`. Service methods take a `Ctx` (`{ userId, userName, orgId, role, orgRole }`, from
   `ctxOf(user)`) as the first argument. Authorization (owner/admin/member, "only your own emails unless admin")
   is checked in the service, not only in the page.
3. **Single responsibility, small files.** One repository per domain, one service per domain. Interfaces in
   contracts, no Drizzle types in contracts (plain records). Open/closed: add methods, do not change the
   meaning of existing ones other agents call.
4. **Server vs client components.** Pages and data loading are server components. Interactivity (menus,
   pop-ups, optimistic buttons, polling) goes in small `"use client"` components that receive plain props.
   Mutations are server actions (`"use server"` files in `src/app/*-actions.ts` or next to the feature).
   Never import server code (`@/server/*`, `@/lib/auth`) into a client component.
5. **The signed-in person:** `requireUser()` from `@/lib/auth` returns a `User` with `id, name, email,
   role ("admin" | "user" = team role in the current org), orgId, orgName, orgSlug, orgRole, platformRole`.
   Also `requireAdmin()`, `requireOwner()`, `requireSuperAdmin()`, `requireViewer()`, `getViewer()`,
   `membershipsOf(userId)`.
6. **Notices:** `(await service(NotificationService)).notify({ orgId, userId, kind, title, body?, href? })`
   (`src/server/services/notification.service.ts`). Kinds: follow_up, lead, team, share, system. (Older rows may
   still have open or click; they show as "Earlier activity" and are never made any more.)
7. **Activity log:** `repos.audit.record({ orgId, actorId, action: "lead.import", targetType, targetId, meta })`
   for admin-visible actions (team changes, imports, deletes, shares, settings).

## UI rules (the user is non-technical; follow these)

- Duolingo-inspired: friendly, rounded, flat colours with a darker "edge" (see `src/components/ShellIcons.tsx`,
  `src/app/styles/*.css`, `src/app/globals.css` tokens). Light and dark theme both work (use the CSS variables,
  never hard-coded greys for text/background). Subtle borders, dark blues, quiet motion. No loading.tsx files.
- Plain words in every label, message and empty state. No jargon ("organization" is fine, "tenant" is not).
- Proper tooltips: give icon-only buttons `aria-label` and the existing `data-tip` tooltip attribute.
- Reuse existing components in `src/components/ui.tsx`, `FormModal`, `SubmitButton`, `ConfirmButton`, `Copy`.
- Mobile works at 375px wide.
- Mobbin is not reachable from here; follow Duolingo patterns from memory and the app's existing style.

## Running and checking

- Typecheck: `npx tsc --noEmit 2>&1 | grep -E '<your files or folders>'`. Other agents are editing other areas at
  the same time, so errors outside your files are not yours: do not fix or revert other agents' files.
  Before you finish, your files must have zero errors.
- Run the app on YOUR port only (given in your task), with your own build folder:
  ```bash
  source /private/tmp/claude-501/-Users-ashish-tracking-openrate/b0311835-3f1a-4c72-90b5-177711980902/scratchpad/dev.env
  export BETTER_AUTH_URL=http://localhost:<PORT> APP_URL=http://localhost:<PORT> NEXT_DIST_DIR=.next-<name>
  npx next dev -p <PORT>    # run in the background; stop it by its exact PID when done (never pkill/killall)
  ```
  The super admin login is in that dev.env file (SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD).
- Make a test organization through the API (works before the sign-up pages exist):
  ```bash
  B=http://localhost:<PORT>; J=/tmp/<name>.cookies
  curl -s -c $J -b $J -H 'content-type: application/json' -H "origin: $B" \
    -d '{"email":"owner-<name>@test.local","password":"testpass123","name":"Test Owner"}' $B/api/auth/sign-up/email
  curl -s -c $J -b $J -H 'content-type: application/json' -H "origin: $B" \
    -d '{"name":"<Name> Test Co","slug":"<name>-test"}' $B/api/auth/organization/create
  ```
  New people must finish onboarding (`users.onboarded_at`) before the app pages show; the onboarding page does it.
- Browser checks: Playwright is installed (`npx playwright`, chromium). Use it headless for screenshots at
  1280px and 375px of the pages you built. Save screenshots under `agent-logs/screenshots/<your-name>/`.
- Do not run `drizzle-kit`, do not add migrations, do not change `src/db/schema.ts` (ask in your final report
  if you need a schema change). Do not commit; the lead agent commits.

## Your log (required)

Keep a running log at `agent-logs/<your-name>.md`: start time, each meaningful step (file changed + why),
checks you ran with their results, problems and how you solved them, and anything left unfinished. Append as
you go, not only at the end. Your final message should summarise the same.
