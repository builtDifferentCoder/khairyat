import { ImageResponse } from "next/og";
import { loadGoogleFont } from "@/lib/og-font";
import { tokens } from "@/styles/tokens";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon() {
  const font = await loadGoogleFont("Anton", 400, "K");
  const { color } = tokens;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          backgroundColor: color.indigo.light,
          color: color["text-on-color"].light,
          fontSize: 50,
          fontWeight: 400,
          lineHeight: 1,
          fontFamily: font ? "Anton" : undefined,
        }}
      >
        {"KHAIRYAT".charAt(0)}
        <div
          style={{
            position: "absolute",
            right: 10,
            bottom: 12,
            width: 10,
            height: 10,
            // The lighter madder (accent's dark-mode value) is the one that reads on indigo.
            backgroundColor: color["brand-dot"].light,
          }}
        />
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Anton", data: font, weight: 400, style: "normal" }] : undefined },
  );
}
