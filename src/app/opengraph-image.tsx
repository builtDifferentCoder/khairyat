import { ImageResponse } from "next/og";
import en from "../../messages/en.json";
import { loadGoogleFont } from "@/lib/og-font";
import { tokens } from "@/styles/tokens";

export const alt = en.meta.ogAlt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const { color, radius } = tokens;
  const font = await loadGoogleFont("Nunito", 900, en.nav.brand + en.foundation.title);
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, backgroundColor: color["bg-warm"].light, color: color.text.light, fontFamily: font ? "Nunito" : undefined }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40 }}>
        <span style={{ width: 48, height: 48, borderRadius: radius.full, backgroundColor: color.sun.light }} />
        {en.nav.brand}
      </div>
      <div style={{ display: "flex", marginTop: 48, maxWidth: 990, fontSize: 74, lineHeight: 1.08 }}>
        {en.foundation.title}
      </div>
    </div>,
    { ...size, fonts: font ? [{ name: "Nunito", data: font, weight: 900, style: "normal" }] : undefined },
  );
}
