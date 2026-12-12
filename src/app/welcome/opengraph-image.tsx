import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "OxynCRM: one place for your team's outreach from Gmail";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const png = await readFile(
    path.join(process.cwd(), "public/brand/oxyn-logo-og.png"),
  );
  const logo = `data:image/png;base64,${png.toString("base64")}`;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#f6f6f4",
        color: "#2b2f36",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <img src={logo} width={72} height={72} alt="" />
        <span style={{ fontSize: 44, color: "#3b6bc0" }}>OxynCRM</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div
          style={{
            fontSize: 72,
            lineHeight: 1.08,
            letterSpacing: "-0.02em",
            maxWidth: 980,
          }}
        >
          One place for your team&apos;s outreach from Gmail
        </div>
        <div style={{ fontSize: 32, color: "#5b616b" }}>
          A shared lead list, follow-ups every morning and a friendly weekly
          league.
        </div>
      </div>
      <div style={{ display: "flex", gap: 14 }}>
        {[
          ["Leads", "#e3f4ea", "#1c7340"],
          ["Follow-ups", "#fdf0e1", "#a5540a"],
          ["The league", "#e8f0fb", "#3b6bc0"],
        ].map(([label, bg, ink]) => (
          <div
            key={label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 20px",
              borderRadius: 999,
              background: bg,
              color: ink,
              fontSize: 26,
            }}
          >
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                background: ink,
              }}
            />
            {label}
          </div>
        ))}
      </div>
    </div>,
    size,
  );
}
