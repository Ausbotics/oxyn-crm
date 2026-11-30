import type { CSSProperties, ReactNode } from "react";
import { PRIZES, hueStyle, prizeFor, type Prize, type PrizeHue, type PrizeLook, type PrizeSize, type PrizeState } from "./prize-table";
import { DRAW, EDGE, LINE, MEDAL, MEDAL_K, PX, SHAPES, dashes, num, scaleAbout } from "./prize-geometry";
import { Beads, FINIAL_CROWN, FINIAL_STAR, GLYPHS, Laurel, Ribbon, Studs } from "./prize-glyphs";

export { PRIZES, hueStyle, prizeFor };
export type { Prize, PrizeHue, PrizeLook, PrizeSize, PrizeState };

/*
 * One prize for every level, twenty in all.
 *
 * Each is a small flat emblem with its own outline and its own drawn object inside: a round medal with a sprout, a scalloped
 * rosette with a bow, a hexagon with a bell, and so on. It is drawn on a 48 x 48 board; the objects are drawn on a 24 x 24 grid
 * (round caps and joins) and set in the middle of the medal.
 *
 * The set grows grander as you climb. Levels 1 to 12 are plain medals. Levels 13 to 16 sit above a ribbon (the number is on it).
 * Levels 17 to 20 are wreathed in a laurel with a star or a crown on top. Past Level 20 the twenty start again, each ringed
 * with a row of beads (more rings the more times round).
 *
 * Won prizes wear their colour: a band of the hue, a soft wash for the face, the object in ink with a touch of the hue.
 * The next prize is the same emblem as a dashed outline in its hue (so you can see what you are heading for).
 * Later ones are the same, dashed in grey. The colours come from the stylesheet (game-level.css) through three custom
 * properties set on the element (see hueStyle).
 */

const SAY: Record<PrizeState, string> = { reached: "your level", passed: "won", next: "the next level", later: "not yet won" };

/**
 * The prize for one level.
 *  reached: the level you are on (full colour)      passed: a level you have won (full colour)
 *  next:    the same emblem, dashed, in its colour  later:  the same emblem, dashed, in grey
 * `showNumber` puts the level number on it: by default on sm (the number is the content) and xl (a small numeral on the ribbon
 * or under the drawing). On md it swaps the drawing for the number; on lg it adds a small number plate.
 * From Level 13 the ribbon, laurel and crest only show on lg and xl; smaller, you see the medal alone.
 * Set `decorative` when words beside it already name the level and prize.
 */
export function LevelPrize({
  level,
  state = "reached",
  size = "md",
  decorative = false,
  showNumber,
}: {
  level: number;
  state?: PrizeState;
  size?: PrizeSize;
  decorative?: boolean;
  showNumber?: boolean;
}) {
  const p = prizeFor(level);
  const sh = SHAPES[p.art];
  const dashed = state === "next" || state === "later";
  const numeral = showNumber ?? (size === "sm" || size === "xl");
  const numberOnly = numeral && (size === "sm" || size === "md");
  const big = size === "lg" || size === "xl";
  const frame = big && !numberOnly ? sh.frame : undefined;
  const onRibbon = numeral && big && frame === "ribbon";
  const under = numeral && size === "xl" && !onRibbon;
  const plate = numeral && size === "lg" && !onRibbon;
  const drawn = !numberOnly;

  const text = String(p.level);
  const digits = Math.min(text.length, 3);
  const faceC = sh.c ?? [24, 24];
  const faceD = sh.face ?? sh.outline;
  const kMedal = frame ? MEDAL_K[frame] : 1;
  const px = PX[size] / 48;

  // The drawing, centred on the face (higher up when a numeral goes under it).
  const gs = size === "xl" ? (sh.xs ?? DRAW.xl) : DRAW[size];
  const [gx, gy] = under ? sh.atNum : sh.at;
  const glyphT = `translate(${num(gx - 12 * gs)} ${num(gy - 12 * gs)}) scale(${gs})`;
  const draw = { "--gw": num(LINE[size] / (gs * px * kMedal)) } as CSSProperties;
  const edge = { strokeWidth: num(EDGE[size] / (px * kMedal)) };

  // A numeral that fills the face (sm and md), or sits under the drawing (xl), or in a plate (lg).
  let numEl: ReactNode = null;
  if (numberOnly) {
    const fs = size === "sm" ? [26, 22.5, 18][digits - 1] * (p.art === 3 ? 0.9 : 1) : [19, 16.5, 13][digits - 1];
    numEl = (
      <text className="lv-num" x={num(24 + (text === "1" ? -0.5 : 0))} y={num(24 + fs * 0.36)} fontSize={fs} textAnchor="middle">
        {text}
      </text>
    );
  } else if (under) {
    const fs = [8.4, 7.4, 6.2][digits - 1] * (frame ? 1.18 : 1);
    numEl = (
      <text className="lv-num" x={num(sh.num[0])} y={num(sh.num[1])} fontSize={num(fs)} textAnchor="middle">
        {text}
      </text>
    );
  }

  const medal = (
    <>
      {dashed ? (
        <>
          <path className="lv-soft" d={sh.outline} />
          <path className="lv-dash" d={sh.outline} pathLength={100} style={edge} {...dashes(sh, size, state)} />
        </>
      ) : (
        <>
          <path className="lv-band" d={sh.outline} />
          <path className="lv-face" d={faceD} transform={scaleAbout(faceC[0], faceC[1], sh.k[0], sh.k[1])} />
          {sh.frame === "star" && p.art === 16 && big && <Studs />}
        </>
      )}
      {drawn && (
        <g className="lv-draw" transform={glyphT} style={draw}>
          {GLYPHS[p.art]}
        </g>
      )}
      {numEl}
    </>
  );

  const body = (
    <>
      {frame === "star" || frame === "crown" ? (
        <g className="lv-crest">
          <Laurel cy={25.4} R={20.4} />
          <path className="lv-fin" d={frame === "star" ? FINIAL_STAR : FINIAL_CROWN} />
        </g>
      ) : null}
      {frame ? <g transform={MEDAL[frame]}>{medal}</g> : medal}
      {frame === "ribbon" && <Ribbon numeral={onRibbon ? text : undefined} fs={[8, 7, 6][digits - 1]} />}
      {plate && (
        <g>
          <rect className="lv-plate" x={num(24 - (7 + digits * 5.6) / 2)} y="34.5" width={num(7 + digits * 5.6)} height="12.5" rx="6.25" />
          <text className="lv-num" x="24" y="43.6" fontSize="9.4" textAnchor="middle">
            {text}
          </text>
        </g>
      )}
    </>
  );

  return (
    <span
      className={`lv-prize ${size} ${state}`}
      data-art={p.art + 1}
      style={hueStyle(p.hue)}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": `Level ${p.level} prize, ${p.words}, ${SAY[state]}` })}
    >
      <svg viewBox="0 0 48 48" focusable="false" aria-hidden="true">
        {p.lap > 0 ? (
          <>
            <Beads lap={p.lap} />
            <g transform={scaleAbout(24, 24, 0.84)}>{body}</g>
          </>
        ) : (
          body
        )}
      </svg>
    </span>
  );
}

export { PX as PRIZE_PX };
