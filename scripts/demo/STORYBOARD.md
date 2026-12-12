# Landing demo video: storyboard

The hero recording on /welcome. About 45 seconds, silent, loops. Recorded by `record-hero.mjs` against a local
copy of the app seeded by `seed-demo.mjs`. The team is invented (Northwind), every address is on the
reserved `.example` domain, and the data lives only in the local `oxyn_dev` database.

One story, told in order: **a rep's morning, from "who do I write to" to "we're winning the week".**
Each scene shows one idea, holds long enough to read (at least 2.5 s on the key moment), and the cursor
always moves to the thing being talked about.

| # | Time | Scene | What the viewer should take away | On screen |
|---|------|-------|----------------------------------|-----------|
| 1 | 0–4 s | Home | "This is my day at a glance." | Home loads; cursor rests on today's goal ring and the follow-ups due today. |
| 2 | 4–13 s | Log an email | "I log what I sent from Gmail in seconds." | Click **Log an email**, type the recipient, pick a template (fills the notes), set follow-up to Friday, save. Toast confirms. |
| 3 | 13–21 s | Shared leads | "Nobody on my team emails the same person twice." | Leads page; hover a lead **held by Daniel**; filter by stage with the new select. |
| 4 | 21–28 s | Follow-ups | "It tells me who to write to again." | Follow-ups list; snooze one, mark one done. |
| 5 | 28–36 s | Campaign | "We track a campaign against a target." | A campaign page; progress bars per person filling towards the goal. |
| 6 | 36–43 s | League | "And it's fun: points, a weekly league, streaks." | Leaderboard; cursor on Maya moving up a place. |
| 7 | 43–45 s | Back home | Loop point. | Return to Home, same framing as frame 1 so the loop is seamless. |

Rules
- 1600×1000, light theme, en-GB, Asia/Kolkata, 30 fps; cursor drawn by the script (arrow/hand + click ripple).
- No dev overlays, no cookie banner, no celebration pop-ups mid-scene (dismissed during warm-up).
- Type at a human pace; never wait on a blank screen longer than 400 ms.
- Export: `hero-demo.mp4` (H.264, ~1.5 MB), `hero-demo.webm` (VP9), `hero-poster.png` (frame 1).
