# Setup queue

Things to set up outside the code. Tick them off as you go. Nothing here is a secret: put the real values in Vercel (Project > Settings > Environment Variables), then redeploy. Never commit them.

## 0. Deploy order (important)

The local `.env` points at the live Neon database, and the app applies new migrations the first time it handles a request. Migrations `0008` to `0013` only add columns and tables, so the old version keeps working, but still:

- [ ] Push the code and let Vercel deploy it **before** anyone runs the app locally against the live database.
- [ ] After deploy, open the site once so the migrations apply, then check Home, Leads and Templates load.

## 1. Phone connector (Claude app)

| Variable | What to put |
|---|---|
| `MCP_ACCESS_TOKEN` | A long random secret, at least 24 characters (for example `openssl rand -hex 24`). Without it `/api/mcp` answers 401. |
| `MCP_USER_EMAIL` | The OxynCRM account the phone acts as. |
| `MCP_ORG_SLUG` | (optional) Which organization, when that account is in several. |

- [ ] Set the variables and redeploy.
- [ ] In your MCP client, add the server URL `https://<your-app>/api/mcp` and send the token as a header: `Authorization: Bearer <MCP_ACCESS_TOKEN>`. The token is never accepted in the URL (`/api/mcp/<token>` answers 404), so it stays out of access logs.
- [ ] Try: "what's due today", "mark the Priya follow-up done", "what's my pipeline".
- Anyone with that token can **change** data (limited to 120 requests a minute; mark done, snooze, replied, stage, deal, note, claim). Keep it private and rotate it by changing the variable. OAuth (each person signs in as themselves) is the safer next step.

## 2. Morning messages (Slack)

| Variable | What to put |
|---|---|
| `CRON_SECRET` | Any long random string. Vercel sends it to the daily job (`/api/cron/follow-ups`, 04:00 UTC); without it the job is switched off. |
| `APP_URL` | The public address, e.g. `https://your-app.vercel.app` (used in Slack links). |
| `SLACK_WEBHOOK_URL` | (optional, old) Only used when there is exactly one organization. Prefer each organization's own link. |

- [ ] Set `CRON_SECRET` and `APP_URL`.
- [ ] Team channel: an owner/admin adds the organization's Slack link on the Team page, then presses "Send today's list".
- [ ] Personal message: each person adds their own link under Settings > Slack (Slack > Apps > Incoming Webhooks > choose yourself > copy the link), then "Send a test message". It is saved per person, per organization.

- [ ] Monday summary: owners and admins get last week's activities, replies, meetings, deals won, goals and campaigns on Mondays (04:00 UTC job), in the team channel and in their own Slack link. Try it with "Send last week's summary" on Team > Organization.
- [ ] Weekly goals: Team > Organization > Weekly goals sets the default (and optional per-person numbers). Downloads (leads, activities, payments as CSV) are on the same tab.

## 3. Dodo Payments

| Variable | What to put |
|---|---|
| `DODO_API_KEY` | `dodo_test_...` for testing, `dodo_live_...` for real money. The prefix picks the Dodo server. |
| `DODO_PRODUCT_ID` | A "pay what you want" product from the Dodo dashboard, used for one-off payments of any amount. |
| `DODO_WEBHOOK_SECRET` | The signing secret of the webhook endpoint (starts `whsec_`). Without it the webhook route answers 404. |
| `DODO_RETURN_URL` | (optional) Where people land after paying. |

- [ ] In Dodo (test mode): create an API key, create the pay-what-you-want product, add a webhook endpoint `https://<your-app>/api/payments/dodo/webhook` and copy its secret.
- [ ] Set the four variables in Vercel and redeploy.
- [ ] Run one test payment and check a row appears in `pay_payments` (the signature check is tested; Dodo's exact webhook fields are not, so send the Vercel log if it errors).
- [ ] Only then switch to the live key and the live webhook endpoint.
- The Billing page (owners and admins, `/billing`) lists your Dodo plans, takes a one-off amount, and shows plans and payments. In test mode, make one recurring product and one "pay what you want" product first.
- Known limits: Dodo can't hold or cancel a payment, a partial refund names the product, and a new subscription stays "incomplete" until it is paid. A plan only appears after its first payment, once the webhook arrives.

## 3b. Tutorial site access links

The lead page's **Access links** card makes 16-hour links to the tutorial site. It stays hidden until both are set.

| Variable | What to put |
|---|---|
| `TUTORIAL_SITE_URL` | The tutorial site's address, e.g. `https://<tutorial-site>` (https, no trailing slash). |
| `TUTORIAL_LINKS_SECRET` | The same value as the tutorial site's `ACCESS_LINKS_API_SECRET` (for example `openssl rand -hex 32`). |

- [ ] Set `ACCESS_LINKS_API_SECRET` and `ACCESS_TOKEN_SECRET` on the tutorial site and deploy it first (without them it answers 503).
- [ ] Set both variables here and redeploy. Migration `0035_lead_access_links` adds the `lead_access_links` table.
- [ ] On a lead, press **Generate access link**, open the link, then **Revoke** it and check it no longer opens.

## 4. Safe local testing (never against the live database)

```bash
DATABASE_URL=" " PGLITE_DIR=<scratch>/pglite SLACK_WEBHOOK_URL=" " APP_URL=http://localhost:3457 \
NEXT_DIST_DIR=.next/preview npx next dev -p 3457
```

A space (not empty) makes the app use a throwaway PGlite database. Afterwards run `git checkout -- tsconfig.json`.

## 5. Later (not started)

- [ ] OAuth for the phone connector.
- [ ] A daily digest by email (needs an email provider such as Resend and its key).
- [ ] Bulk lead actions and duplicate merging on import.
- [ ] Currency per organization and a separate meeting date.
