# OxynCRM

One place for your team's outreach from Gmail: a shared lead list so nobody emails the same person twice,
follow-up reminders (and a Slack morning list), and a friendly weekly league that keeps the team sending.

You keep writing and sending every email from your own Gmail. OxynCRM never sends email, and it does not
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

## Points and goals

- Daily goals: **Log 3 emails**, **Take 1 lead**, **Follow up on time**.
- The leaderboard's leaders: **Most emails sent**, **Most leads contacted**, **Longest streak**.
- Insights show emails sent per day, when you send, how many went to leads, and follow-ups.

## Old links

Emails sent before December 2026 may contain links that start with `/c/`. They still take people to the
address that was saved, but nothing about the visit is recorded.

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
   - `SLACK_ENCRYPTION_KEY` (recommended): the key that encrypts the saved Slack links in the database. Make one with
     `openssl rand -base64 32` (it must be 32 bytes, base64). If it isn't set, the key is derived from `BETTER_AUTH_SECRET`,
     so **changing `BETTER_AUTH_SECRET` would make every saved Slack link unreadable** (people would have to paste them
     again). Set `SLACK_ENCRYPTION_KEY` explicitly and keep it; changing it has the same effect. Links saved before
     encryption existed are encrypted by the hourly cron run, or when they are next saved.
4. Click **Deploy**. Sign up, start your organization, then invite your team from **Team**.

The platform admin account is created automatically when the app starts.

## Slack morning reminder

Each morning at 9:30 am India time, the app posts one message in each organization's Slack channel listing every follow-up that is due, grouped by person. Nothing due means no message.

1. In Slack, create an app (api.slack.com/apps) → **Incoming Webhooks** → turn it **On** → **Add New Webhook to Workspace** → pick the channel (for example `#follow-ups`) → copy the link.
2. In OxynCRM, open **Team → Organization**, paste the link and save. Press **Send a test message** to check it.
3. In Vercel → your project → **Settings → Environment Variables**, set `CRON_SECRET` (any long random text) and `APP_URL` (your app's address), then **Redeploy**.
   `SLACK_WEBHOOK_URL` is only a fallback for an organization that has no link of its own.

---

## For developers

- Next.js 15 (App Router, server actions) with [Drizzle ORM](https://orm.drizzle.team). The tables, indexes and types are in `src/db/schema.ts`.
- Database: a normal Postgres server (Aiven, Supabase, RDS, ...) for any `DATABASE_URL`, `@neondatabase/serverless` for neon.tech, or [PGlite](https://pglite.dev) stored in `./.data` when `DATABASE_URL` is empty.
- Changing the database: edit `src/db/schema.ts`, run `npm run db:generate`, and read the new file in `drizzle/`. The app applies pending files by itself the first time it starts (`src/db/index.ts`), so a running app costs one quick check per start. Write migrations so they are safe to run twice.
- A database made before Drizzle was added is recognised and adopted as it is: the first migration (`0000_baseline`) describes it and is skipped, then the later ones run.
- Pages and server actions call services (`src/server/services`), which use the repositories (`src/server/repositories`). Only `src/server/repositories/drizzle/` touches the database, and every read and write is scoped to one organization.
- Sign-in is [Better Auth](https://better-auth.com) (`src/server/auth/auth.ts`, endpoints at `/api/auth/*`).
- No recipient activity is recorded. `GET /c/<token>/<n>` only redirects (302) to a URL saved for an older email, and writes nothing. New emails get no links.
- Kept with older data but no longer written: the `open_events`, `click_events` and `links` tables (links are still read by `/c/`), the `open_count`, `maybe_count`, `click_count`, `first_open_at` and `last_open_at` columns on emails, and `last_ip` / `last_ip_at` on users. Older `opened`, `maybe` and `clicked` statuses are read as `sent`, and older `open` / `click` notices show as "Earlier activity".
- Every page checks access on the server: members only see their own emails, and owners and admins can see everyone in their organization.
- Backing up a live database: use `pg_dump` from the same major version as the server (for example `docker run postgres:18-alpine pg_dump ...`). Keep the file out of git; `.data` is already ignored.
- Putting saved data into a new database: first start the app once with `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` empty (it only builds the tables), stop it, load the data file with `psql`, then start it normally. Loading it into a database where the platform admin was already created will clash on that admin's email.
- Times are stored as exact moments (`timestamptz`, which Postgres keeps in UTC) and the server never converts them. They are turned into local time only in the browser (`src/lib/when.ts`, using date-fns), so everyone sees their own timezone, including people who open a shared link.
