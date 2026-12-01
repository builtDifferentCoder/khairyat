import { ImageResponse } from "next/og";
import { loadFraunces } from "@/lib/og-font";
import { tokens } from "@/styles/tokens";

export const alt = "Khairiyat — A daily WhatsApp check-in for parents who live alone";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const HEADLINE = "Know Ammi and Abbu are okay. Every single morning.";
const WORDMARK = "Khairiyat";

/** Share image built from the design tokens (paper background, green wordmark, marigold sun). */
export default async function OpengraphImage() {
  const font = await loadFraunces(`${HEADLINE}${WORDMARK}`);
  const { color } = tokens;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          backgroundColor: color.paper["50"],
          fontFamily: font ? "Fraunces" : undefined,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 40, height: 40, borderRadius: 999, backgroundColor: color.marigold["500"] }} />
          <div style={{ fontSize: 44, fontWeight: 600, color: color.green["700"] }}>{WORDMARK}</div>
        </div>
        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.15, fontWeight: 600, color: color.ink["900"] }}>
          {HEADLINE}
        </div>
        <div style={{ display: "flex", height: 12, width: 160, borderRadius: 999, backgroundColor: color.green["700"] }} />
      </div>
    ),
    {
      ...size,
      fonts: font ? [{ name: "Fraunces", data: font, weight: 600, style: "normal" }] : undefined,
    },
  );
}
