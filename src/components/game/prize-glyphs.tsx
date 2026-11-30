import type { ReactNode } from "react";
import { burst, num, pt, roundPoly, type Pt } from "./prize-geometry";

// ---------- The twenty drawings (24 x 24 grid) ----------
// Four kinds of line: gl is a line in ink, gf a shape filled with the prize colour and outlined in ink, gk a solid ink dot,
// gw a shape filled with the face colour (a hole, a window, a cap of snow).

const STAR = roundPoly(burst(12, 12.9, 5, 10.4, 4.5), 1);
const RAYS = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const [x1, y1] = [12 + 7.4 * Math.cos(a), 12 + 7.4 * Math.sin(a)];
  const [x2, y2] = [12 + 10.4 * Math.cos(a), 12 + 10.4 * Math.sin(a)];
  return `M${num(x1)} ${num(y1)}L${num(x2)} ${num(y2)}`;
}).join("");

export const GLYPHS: ReactNode[] = [
  // 1 Sprout
  <>
    <path className="lv-gl" d="M4.5 20.5h15M12 20.5v-10" />
    <path className="lv-gf" d="M12 15.5c0-4-2.5-6.5-7-6.5 0 4 2.5 6.5 7 6.5Z" />
    <path className="lv-gf" d="M12 11.5c0-4.5 2.5-7 7-7 0 4.5-2.5 7-7 7Z" />
  </>,
  // 2 Ribbon (a bow)
  <>
    <path className="lv-gl" d="M11 14.2 8.6 20.6M13 14.2l2.4 6.4" />
    <path className="lv-gf" d="M12 12.5C10 8.5 6.2 6.8 4.6 8.4 3 10 5 14 12 12.5Z" />
    <path className="lv-gf" d="M12 12.5c2-4 5.8-5.7 7.4-4.1 1.6 1.6-.4 5.6-7.4 4.1Z" />
    <circle className="lv-gf" cx="12" cy="12.5" r="2" />
  </>,
  // 3 Bell
  <>
    <path className="lv-gl" d="M12 3.4v2.4" />
    <path className="lv-gf" d="M6.6 17.2v-5.7a5.4 5.4 0 0 1 10.8 0v5.7l1.7 1.8H4.9Z" />
    <circle className="lv-gf" cx="12" cy="21" r="1.5" />
  </>,
  // 4 Compass
  <>
    <circle className="lv-gl" cx="12" cy="12" r="9.3" />
    <path className="lv-gl" d="M12 2.7v2M12 21.3v-2M2.7 12h2M21.3 12h-2" />
    <g transform="rotate(45 12 12)">
      <path className="lv-gf" d="M12 6.2 14.3 12H9.7Z" />
      <path className="lv-gl" d="M12 17.8 9.7 12h4.6Z" />
    </g>
    <circle className="lv-gk" cx="12" cy="12" r="1" />
  </>,
  // 5 Lantern
  <>
    <path className="lv-gl" d="M12 2.8v2.2M12 20.6v2.2" />
    <path className="lv-gf" d="M12 7c4 0 6.6 2.7 6.6 5.8S16 18.6 12 18.6s-6.6-2.7-6.6-5.8S8 7 12 7Z" />
    <path className="lv-gl" d="M12 7c-2.4 2-2.4 9.6 0 11.6M12 7c2.4 2 2.4 9.6 0 11.6" />
    <path className="lv-gk" d="M9 5h6v2H9ZM9 18.6h6v2H9Z" />
  </>,
  // 6 Kite
  <>
    <path className="lv-gf" d="M12 2.5 18.2 9.3 12 17 5.8 9.3Z" />
    <path className="lv-gl" d="M12 2.5V17M5.8 9.3h12.4" />
    <path className="lv-gl" d="M12 17c-2.2 1.2 2.2 2.4 0 3.6" />
    <path className="lv-gk" d="M9.9 21.9 12 20.6l2.1 1.3Z" />
  </>,
  // 7 Anchor
  <>
    <path className="lv-gl" d="M12 7.6v13.4M8.4 11.2h7.2" />
    <path className="lv-gl" d="M4.6 13.6c.4 4 3.3 7.4 7.4 7.4s7-3.4 7.4-7.4" />
    <path className="lv-gl" d="M2.7 15.3l1.9-2.1 2.4 2M21.3 15.3l-1.9-2.1-2.4 2" />
    <circle className="lv-gf" cx="12" cy="5.3" r="2.4" />
  </>,
  // 8 Key
  <g transform="translate(.5 .5) translate(12 12) scale(1.08) rotate(45) translate(-12 -12)">
    <path className="lv-gl" d="M10.1 12h11.4M17.2 12v3.2M20.8 12v2.4" />
    <circle className="lv-gf" cx="6.2" cy="12" r="3.9" />
    <circle className="lv-gw" cx="6.2" cy="12" r="1.2" />
  </g>,
  // 9 Trophy
  <>
    <path className="lv-gl" d="M7.5 5.6H4.6v1.8a3.2 3.2 0 0 0 3.2 3.2M16.5 5.6h2.9v1.8a3.2 3.2 0 0 1-3.2 3.2M12 14.5v3" />
    <path className="lv-gf" d="M7.5 3.8h9v6.2a4.5 4.5 0 0 1-9 0Z" />
    <path className="lv-gf" d="M8.4 17.5h7.2v2.9H8.4Z" />
  </>,
  // 10 Star
  <path className="lv-gf" d={STAR} />,
  // 11 Crown
  <>
    <path className="lv-gf" d="M4.2 18 5.6 8.2l4.4 4.3L12 6l2 6.5 4.4-4.3 1.4 9.8Z" />
    <path className="lv-gl" d="M4.6 20.9h14.8" />
    <path className="lv-gk" d="M5.6 5.3a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2ZM12 3.1a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2ZM18.4 5.3a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z" />
  </>,
  // 12 Comet
  <>
    <path className="lv-gl" d="M12.2 11.8 20 4M13.4 15.6l6.4-6.4M8.4 11.2 15.6 4" />
    <circle className="lv-gf" cx="8.6" cy="15.4" r="4.2" />
  </>,
  // 13 Feather (a quill)
  <>
    <path className="lv-gf" d="M19.6 4.4C13 3.8 7.4 7.4 7.2 13.6c0 1.8.4 3.2 1.2 4.3.8-.9 1.8-1.5 3-2 4-1.7 7.2-5.5 8.2-11.5Z" />
    <path className="lv-gl" d="M4.2 20.2 15.6 8.8" />
    <path className="lv-gl" d="M10.4 14.2l2.6.6" />
  </>,
  // 14 Rocket
  <>
    <path className="lv-gw" d="M7.9 12.6 5 15.6v3.2l3.4-1.7ZM16.1 12.6l2.9 3v3.2l-3.4-1.7Z" />
    <path className="lv-gf" d="M12 2.4c3.4 2.6 4.6 6.4 4.1 12.1H7.9C7.4 8.8 8.6 5 12 2.4Z" />
    <circle className="lv-gw" cx="12" cy="9.4" r="1.9" />
    <path className="lv-gl" d="M9.8 17.6c0 1.8.8 3.2 2.2 4.2 1.4-1 2.2-2.4 2.2-4.2" />
  </>,
  // 15 Lighthouse
  <>
    <path className="lv-gl" d="M5 6.6h3M16 6.6h3M6 3.4l2.3 1.6M18 3.4l-2.3 1.6" />
    <path className="lv-gf" d="M8.9 21.5l1.5-12.2h3.2l1.5 12.2Z" />
    <path className="lv-gl" d="M9.7 15.2h4.6M9.3 18.4h5.4M6.5 21.5h11" />
    <path className="lv-gw" d="M10.3 5.8h3.4v3.5h-3.4Z" />
    <path className="lv-gf" d="M9.4 5.8 12 3l2.6 2.8Z" />
  </>,
  // 16 Mountain
  <>
    <path className="lv-gw" d="M12.8 19.5 17.3 12l4.6 7.5Z" />
    <path className="lv-gf" d="M2.2 19.5 10 6l7.8 13.5Z" />
    <path className="lv-gw" d="M7.5 10.7 10 6l2.5 4.7-1.4-.8-1.1 1.2L8.9 9.9Z" />
    <path className="lv-gl" d="M2.2 19.5h19.7" />
  </>,
  // 17 Planet
  <g transform="rotate(-24 12 12)">
    <path className="lv-gl" d="M1.8 12A10.2 3.3 0 0 1 22.2 12" />
    <circle className="lv-gf" cx="12" cy="12" r="5.8" />
    <path className="lv-gl" d="M1.8 12A10.2 3.3 0 0 0 22.2 12" />
  </g>,
  // 18 Moon
  <>
    <path className="lv-gf" d="M19.1 15.3A8.6 8.6 0 1 1 10.4 3.9 7.2 7.2 0 0 0 19.1 15.3Z" />
    <path className="lv-gk" d="M19 4.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM21.4 9.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6Z" />
  </>,
  // 19 Gem
  <>
    <path className="lv-gf" d="M7.4 4.6h9.2l4.2 5L12 20.4 3.2 9.6Z" />
    <path className="lv-gl" d="M3.2 9.6h17.6M9.2 4.6 7.6 9.6 12 20.4M14.8 4.6l1.6 5L12 20.4" />
  </>,
  // 20 Sun
  <>
    <path className="lv-gl" d={RAYS} />
    <circle className="lv-gf" cx="12" cy="12" r="4.8" />
  </>,
];

// ---------- Frames (Level 13 and up) and the ring past Level 20 ----------

/** A mini star or crown that sits on top of a laurel. Centred on x = 24, near the top of the board. */
export const FINIAL_STAR = roundPoly(burst(24, 5.4, 5, 4.6, 2.1), 0.6);
export const FINIAL_CROWN = "M18.2 9.4 18.9 3.6 21.6 5.7 24 2.3 26.4 5.7 29.1 3.6 29.8 9.4Z";

/** Leaves up each side from the bottom, round a centre. */
export function Laurel({ cy, R }: { cy: number; R: number }) {
  const leaves: ReactNode[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const phi = ((16 + i * 22) * Math.PI) / 180;
      const x = 24 + side * R * Math.sin(phi);
      const y = cy + R * Math.cos(phi);
      // The leaf lies along the branch and leans a little outward.
      const along = (Math.atan2(-Math.sin(phi), side * Math.cos(phi)) * 180) / Math.PI;
      leaves.push(<ellipse key={`${side}${i}`} className="lv-leaf" cx={num(x)} cy={num(y)} rx="1.8" ry="3.5" transform={`rotate(${num(along - 90 + side * 26)} ${num(x)} ${num(y)})`} />);
    }
  }
  const branch = (side: number) => {
    const p = (t: number): Pt => [24 + side * (R - 1.6) * Math.sin(t), cy + (R - 1.6) * Math.cos(t)];
    return `M${pt(p((8 * Math.PI) / 180))}A${R - 1.6} ${R - 1.6} 0 0 ${side > 0 ? 0 : 1} ${pt(p((132 * Math.PI) / 180))}`;
  };
  return (
    <g>
      <path className="lv-stem" d={`${branch(-1)}${branch(1)}`} />
      {leaves}
    </g>
  );
}

/** The ribbon under a medal: a label with a folded tail at each end. */
export function Ribbon({ numeral, fs }: { numeral?: string; fs: number }) {
  return (
    <g>
      <path className="lv-tail" d="M8.5 37.4H2.4l4.2 4.8L2.4 47h6.1Z" />
      <path className="lv-tail" d="M39.5 37.4h6.1l-4.2 4.8 4.2 4.8h-6.1Z" />
      <path className="lv-label" d="M8.5 35.2h31v10.4h-31Z" />
      {numeral && (
        <text className="lv-num" x="24" y={num(40.4 + fs * 0.36)} fontSize={fs} textAnchor="middle">
          {numeral}
        </text>
      )}
    </g>
  );
}

/** Past the last prize: a ring of beads round the edge, and a fine line more the more times round. */
export function Beads({ lap }: { lap: number }) {
  const dots = Array.from({ length: 28 }, (_, i) => {
    const a = (i * 2 * Math.PI) / 28;
    return <circle key={i} className="lv-bead" cx={num(24 + 22.6 * Math.cos(a))} cy={num(24 + 22.6 * Math.sin(a))} r="0.95" />;
  });
  return (
    <g>
      <circle className="lv-ring" cx="24" cy="24" r="22.6" />
      {dots}
      {lap >= 2 && <circle className="lv-ring fine" cx="24" cy="24" r="20.7" />}
      {lap >= 3 && <circle className="lv-ring fine" cx="24" cy="24" r="19.4" />}
    </g>
  );
}

/** The milled edge of the coin on Level 17: small round studs on its band. */
export function Studs() {
  return (
    <g className="lv-studs">
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i * 2 * Math.PI) / 24;
        return <circle key={i} cx={num(24 + 20.3 * Math.cos(a))} cy={num(24 + 20.3 * Math.sin(a))} r="0.8" />;
      })}
    </g>
  );
}
