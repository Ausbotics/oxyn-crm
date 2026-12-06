import { leagueFor, type Level } from "@/lib/game";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { hueStyle, prizeFor } from "./LevelPrize";

const fmt = (n: number) => n.toLocaleString("en-US");
const points = (n: number) => `${fmt(n)} ${n === 1 ? "point" : "points"}`;

export function LevelBar({ level, compact = false, total }: { level: Level; compact?: boolean; total?: number }) {
  const have = total ?? level.to - level.toGo;
  const next = leagueFor(level.level).nextName ?? "the next milestone";
  const here = leagueFor(level.level).name;
  const done = Math.min(1, Math.max(0, level.progress));
  const ends = [fmt(level.from), fmt(level.to)];

  return (
    <span className={`lv-bar${compact ? " compact" : ""}`} style={hueStyle(prizeFor(level.level).hue)}>
      <span
        className="lv-line"
        role="progressbar"
        aria-label={`Progress from ${here} to ${next}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.floor(done * 100)}
        aria-valuetext={`${points(level.toGo)} to ${next}`}
      >
        <LeagueBadge level={level.level} size={compact ? 24 : 32} showTier={false} decorative />
        <span className="lv-track">
          {done > 0 && <span className="lv-fill" style={{ width: `${(done * 100).toFixed(2)}%` }} />}
        </span>
        <LeagueBadge level={level.level + 1} size={compact ? 24 : 32} showTier={false} state="next" decorative />
      </span>
      {!compact && (
        <span className="lv-ends num" aria-hidden="true">
          {ends.map((e, i) => (
            <span key={i} className={`lv-end${e.length >= 5 ? " long" : ""}`}>
              {e}
            </span>
          ))}
        </span>
      )}
      <span className="lv-cap num">
        {compact ? (
          `${points(level.toGo)} to ${next}`
        ) : (
          <>
            <b>{points(have)}</b> · {fmt(level.toGo)} to {next}
          </>
        )}
      </span>
    </span>
  );
}
