import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChartCard, Donut, followUpSlices, withSeriesColors } from "@/components/charts";
import { PlatformIcon, SettingsIcon, ShareIcon } from "@/components/ShellIconsMore";
import { AccountIcon, ProfileIcon } from "@/components/ShellIcons";
import { Clock } from "@/components/home/icons";
import { EnvelopesIcon } from "@/components/onboarding/Choices";
import { ResultIcon, type IconName } from "@/components/results/icons";
import { LevelCard } from "@/components/game/LevelCard";
import { getBoardPlace } from "@/components/game/state";
import { leftMs, span } from "@/components/leads/lead-format";
import { FEATURE_WORDS, lowestTierWith, type Feature } from "@/server/plans/plans";
import { levelFor } from "@/lib/game-levels";
import { requireUser } from "@/lib/auth";
import { ConsentGateDemo, CountUpDemo } from "./Demos";

export const metadata: Metadata = { title: "Unused UI preview" };

// Temporary page: shows every unused component and the output of the unused functions
// that are safe to call. Sample data only. Delete this folder together with the unused code.

const RESULT_ICONS: IconName[] = ["send", "clock", "flag", "inbox", "search", "mail", "check"];

function Tile({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 6, padding: 12, border: "1px solid var(--line, #ddd)", borderRadius: 10, minWidth: 96 }}>
      <div style={{ display: "grid", placeItems: "center", minHeight: 32 }}>{children}</div>
      <code style={{ fontSize: 12 }}>{name}</code>
    </div>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>{children}</div>;
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="card" style={{ padding: 20, display: "grid", gap: 12 }}>
      <div>
        <h2 className="card-title">{title}</h2>
        {note && <p className="chart-note">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function UnusedPreviewPage() {
  const user = await requireUser();

  const followUps = followUpSlices({ onTime: 18, late: 6, waiting: 9, closed: 4 });
  const sources = withSeriesColors(
    [
      { label: "LinkedIn", value: 42 },
      { label: "Referral", value: 27 },
      { label: "Website", value: 19 },
      { label: "Event", value: 11 },
      { label: "Cold list", value: 8 },
      { label: "Partner", value: 5 },
      { label: "Podcast", value: 3 },
    ],
    5,
  );
  const single = withSeriesColors([{ label: "Gmail", value: 30 }]);
  const empty = followUpSlices({ onTime: 0, late: 0, waiting: 0, closed: 0 });

  const place = await getBoardPlace(user.id, user.orgId);
  const heldYesterday = leftMs(new Date(Date.now() - 86_400_000));
  const features = Object.keys(FEATURE_WORDS) as Feature[];

  return (
    <main className="page" style={{ display: "grid", gap: 16 }}>
      <div>
        <h1>Unused UI preview</h1>
        <p className="chart-note">Everything here is defined in the code but not used by any real page. Sample data only.</p>
      </div>

      <h2>Donut chart</h2>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))" }}>
        <ChartCard title="Follow-up outcomes" note="Four fixed categories, with percentages">
          <Donut label="Follow-up outcomes" slices={followUps} centerValue="37" centerLabel="follow-ups" />
        </ChartCard>
        <ChartCard title="Leads by source" note="Top 5 plus an “Other” slice">
          <Donut label="Leads by source" slices={sources} centerValue="115" centerLabel="leads" />
        </ChartCard>
        <ChartCard title="Counts only" note="percents={false}, size={200}">
          <Donut label="Leads by source" slices={sources} centerValue="115" centerLabel="leads" percents={false} size={200} />
        </ChartCard>
        <ChartCard title="Single slice" note="One category fills the ring">
          <Donut label="Sent from" slices={single} centerValue="30" centerLabel="emails" />
        </ChartCard>
        <ChartCard title="Empty" note="All values zero">
          <Donut label="Follow-up outcomes" slices={empty} centerValue="0" centerLabel="follow-ups" />
        </ChartCard>
      </div>

      <Section title="Old sidebar icons" note="ShellIconsMore.tsx and ShellIcons.tsx. The sidebar now uses Tabler icons.">
        <Row>
          <Tile name="ShareIcon"><ShareIcon /></Tile>
          <Tile name="SettingsIcon"><SettingsIcon /></Tile>
          <Tile name="PlatformIcon"><PlatformIcon /></Tile>
          <Tile name="ProfileIcon"><ProfileIcon /></Tile>
          <Tile name="AccountIcon"><AccountIcon /></Tile>
        </Row>
      </Section>

      <Section title="Other unused icons">
        <Row>
          <Tile name="Clock (home)">
            <span style={{ background: "var(--a-fill, #1cb0f6)", borderRadius: 8, padding: 4, display: "inline-grid" }}><Clock /></span>
          </Tile>
          <Tile name="EnvelopesIcon"><EnvelopesIcon /></Tile>
          {RESULT_ICONS.map((n) => (
            <Tile key={n} name={`ResultIcon "${n}"`}><ResultIcon name={n} size={24} /></Tile>
          ))}
        </Row>
      </Section>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))" }}>
        <LevelCard level={levelFor(1340)} name="sample" />
        <LevelCard level={levelFor(40)} name="sample, early" />
      </div>

      <Section title="useCountUp" note="Hook from celebrate/parts.tsx, counting 0 → 1,250.">
        <CountUpDemo />
      </Section>

      <Section title="ConsentGate" note="Shows its children only if the visitor allowed analytics cookies.">
        <ConsentGateDemo />
      </Section>

      <Section title="Unused functions (live output)">
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
          <li>
            <code>getBoardPlace(you)</code>: <code>{JSON.stringify(place)}</code>
          </li>
          <li>
            <code>leftMs(held 1 day ago)</code>: <code>{heldYesterday}</code> ms (about {span(heldYesterday)} left on the hold)
          </li>
          <li>
            <code>lowestTierWith(feature)</code>:
            <ul>
              {features.map((f) => (
                <li key={f}>
                  {FEATURE_WORDS[f]}: <code>{lowestTierWith(f)}</code>
                </li>
              ))}
            </ul>
          </li>
        </ul>
      </Section>

      <Section title="Not shown here" note="These either have no UI or would change data, so the page doesn't run them.">
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
          <li><code>StreakCell</code>, <code>StampCountCell</code> (game/GameData.tsx): table cells that need the team game data provider, blank without it.</li>
          <li><code>deleteAllLeads</code> (lead-actions.ts): deletes every lead.</li>
          <li><code>resetDerivedKeys</code>, <code>resetSecretBoxKey</code>: clear cached encryption keys.</li>
          <li><code>PaymentGateway.getPayment</code>, <code>capture</code>: call the payment provider; capture always throws.</li>
          <li><code>pruneOlderThan</code> (notifications), <code>setPerson</code> (goals): database writes.</li>
          <li><code>STATUS_OUTCOME</code>: a status→colour map, nothing visual on its own.</li>
        </ul>
      </Section>
    </main>
  );
}
