# OxynCRM

One place for your team's outreach from Gmail: a shared lead list so nobody emails the same person twice,
follow-up reminders (and a Slack morning list), and a friendly weekly league that keeps the team sending.

You keep writing and sending every email from your own Gmail. OxynCRM never emails your leads, and it does not
watch what the person you wrote to does with it: no tracking picture, no tracked links, no open or click counts.

## How to use it (every email)

1. Write your email in Gmail.
2. In OxynCRM, press **Log an email** and type who it's to (or press **Email** on a lead in the lead list).
3. Send it from Gmail, then press **I've sent it** in OxynCRM.

That's it. A sent email earns 1 point, and 2 more when it's to a lead from the shared lead list (so up to 3).
If follow-up reminders are on, the person shows up on your home page when it's time to write again.

## The lead list

- Everyone in the organization shares one list of people to email. Add them one by one or bring in a CSV file.
- Pressing **Email** on a lead holds it for you for 2 days. When you mark the email sent, the lead is
  **contacted** and locked, so nobody else on the team emails them. Only an admin can unlock it.

## Who sees what

- **Organizations:** each one keeps its own emails, leads and league. Nothing crosses between them.
  One account can belong to several organizations.
- **Owner and admins:** see everyone's emails in their organization and manage the team on the **Team** page.
- **Members:** see only their own emails, plus the shared lead list and the leaderboard.
- **Platform admin:** one person (`SUPERADMIN_EMAIL`) who looks after every organization.

## Todos

- **Todos** is an endless pin board the whole organization can see. Each person's todos for a day share one sticky note,
  and each person has their own note color.
- Click an empty spot to pin a todo there. Scroll or drag the board to move around, ctrl + scroll or pinch to zoom, and
  drag a note to move it; it stays there for everyone. The board opens on your
  own latest note; press 0 to go back to it.
- **Collapse mine** moves all of your notes onto your latest one. Notes in the same place show as a pile with a count, and
  can be dragged off one by one. **Select mine** selects all of your notes, so that dragging one moves them all.
- Moves are kept in the browser and saved 10 seconds after the last one. Closing the page sooner doesn't lose them: they
  are saved the next time you open the board in that browser.
- Click a todo's text to tick it off, and the pencil to change or archive it.
- Members add, edit, move, tick off and archive their own todos. Owners and admins can do that for anyone,
  and are asked to confirm before ticking off, archiving or restoring someone else's.
- Todos are never deleted, only archived. **Settings → Todo reminders → See archived todos** lists them, to restore.
- Your pending todos are emailed to you once a day unless you change that in **Settings → Todo reminders**: every so
  many hours, days, weeks or months, or off.

## Points and goals

- Daily goals: **Log 3 emails**, **Take 1 lead**, **Follow up on time**.
- The leaderboard's leaders: **Most emails sent**, **Most leads contacted**, **Longest streak**.
- Insights show emails sent per day, when you send, how many went to leads, and follow-ups.

## Old links

Emails sent before December 2026 may contain links that start with `/c/`. Those links no longer work and
return 404.

---

## Try it on your computer

You need Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD and BETTER_AUTH_SECRET
npm run dev
```

Open http://localhost:3000, sign up, and start your organization. The platform admin signs in with the
`SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` from `.env.local`.
Without a `DATABASE_URL` the data is stored in the `.data` folder, so there's no database to set up.

## Put it online (free)

1. **Database:** create a free project at [neon.tech](https://neon.tech) and copy its connection string (starts with `postgresql://`).
2. **Code:** push this folder to a GitHub repository.
3. **Hosting:** at [vercel.com](https://vercel.com), click **Add New → Project**, pick the repository, and add these environment variables:
   - `DATABASE_URL`: the Neon connection string
   - `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_NAME`: the platform admin account
   - `BETTER_AUTH_SECRET`: any long random text; `BETTER_AUTH_URL` and `APP_URL`: your app's address
   - `SLACK_ENCRYPTION_KEY` (required): the key that encrypts the saved Slack links in the database. Make one with
     `openssl rand -base64 32` (it must be 32 bytes, base64). Keep it: changing it makes every saved Slack link
     unreadable (people would have to paste them again).
4. Click **Deploy**. Sign up, start your organization, then invite your team from **Team**.

The platform admin account is created automatically when the app starts.

## Slack morning reminder

Each morning at 9:30 am India time, the app posts one message in each organization's Slack channel listing every follow-up that is due, grouped by person. Nothing due means no message.

1. In Slack, create an app (api.slack.com/apps) → **Incoming Webhooks** → turn it **On** → **Add New Webhook to Workspace** → pick the channel (for example `#follow-ups`) → copy the link.
2. In OxynCRM, open **Team → Organization**, paste the link and save. Press **Send a test message** to check it.
3. In Vercel → your project → **Settings → Environment Variables**, set `CRON_SECRET` (any long random text) and `APP_URL` (your app's address), then **Redeploy**.
   `SLACK_WEBHOOK_URL` is only a fallback for an organization that has no link of its own.

## Todo reminder emails

1. Create an account at [resend.com](https://resend.com), verify your domain and make an API key.
2. In Vercel, set `RESEND_API_KEY`, `EMAIL_FROM` (for example `OxynCRM <todos@example.com>`, on that domain),
   `CRON_SECRET` and `APP_URL`, then **Redeploy**. Without the first two, no reminder is sent.
3. For reminders every few **hours**, add `APP_URL` and `CRON_SECRET` as repository secrets in GitHub (**Settings → Secrets
   and variables → Actions**). `.github/workflows/todo-reminders.yml` then checks every hour. Vercel's free plan only
   checks once a day, at 9:30 am India time, so without this step hourly choices arrive once a day.

---

## For developers

- Next.js 15 (App Router, server actions) with [Drizzle ORM](https://orm.drizzle.team). The tables, indexes and types are in `src/db/schema.ts`.
- Database: a normal Postgres server (Aiven, Supabase, RDS, ...) for any `DATABASE_URL`, `@neondatabase/serverless` for neon.tech, or [PGlite](https://pglite.dev) stored in `./.data` when `DATABASE_URL` is empty.
- Changing the database: edit `src/db/schema.ts`, run `npm run db:generate`, and read the new file in `drizzle/`. Apply pending files with `npm run db:migrate` (locally and before each deploy); the app does not migrate by itself. Write migrations so they are safe to run twice.
- A database made before Drizzle was added is recognised and adopted as it is: the first migration (`0000_baseline`) describes it and is skipped, then the later ones run.
- Pages and server actions call services (`src/server/services`), which use the repositories (`src/server/repositories`). Only `src/server/repositories/drizzle/` touches the database, and every read and write is scoped to one organization.
- Sign-in is [Better Auth](https://better-auth.com) (`src/server/auth/auth.ts`, endpoints at `/api/auth/*`).
- No recipient activity is recorded. New emails get no links, and old `/c/` links return 404.
- Kept with older data but no longer written: the `open_events`, `click_events` and `links` tables, the `open_count`, `maybe_count`, `click_count`, `first_open_at` and `last_open_at` columns on emails, and `last_ip` / `last_ip_at` on users. Older `opened`, `maybe` and `clicked` statuses are read as `sent`, and older `open` / `click` notices show as "Earlier activity".
- Every page checks access on the server: members only see their own emails, and owners and admins can see everyone in their organization.
- Backing up a live database: use `pg_dump` from the same major version as the server (for example `docker run postgres:18-alpine pg_dump ...`). Keep the file out of git; `.data` is already ignored.
- Putting saved data into a new database: first start the app once with `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` empty (it only builds the tables), stop it, load the data file with `psql`, then start it normally. Loading it into a database where the platform admin was already created will clash on that admin's email.
- Times are stored as exact moments (`timestamptz`, which Postgres keeps in UTC) and the server never converts them. They are turned into local time only in the browser (`src/lib/when.ts`, using date-fns), so everyone sees their own timezone, including people who open a shared link.
