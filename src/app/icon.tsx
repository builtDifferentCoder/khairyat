import { ImageResponse } from "next/og";
import { loadGoogleFont } from "@/lib/og-font";
import { tokens } from "@/styles/tokens";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Wordmark favicon: a bold lowercase "k" on indigo with the madder dot. Radius stays at 8px (radius.md). */
export default async function Icon() {
  const font = await loadGoogleFont("Schibsted Grotesk", 700, "k");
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
          borderRadius: 8,
          backgroundColor: color.primary.light,
          color: color["on-primary"].light,
          fontSize: 50,
          fontWeight: 700,
          lineHeight: 1,
          fontFamily: font ? "Schibsted Grotesk" : undefined,
        }}
      >
        {"k"}
        <div
          style={{
            position: "absolute",
            right: 10,
            bottom: 12,
            width: 10,
            height: 10,
            borderRadius: 10,
            // The lighter madder (accent's dark-mode value) is the one that reads on indigo.
            backgroundColor: color.accent.dark,
          }}
        />
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Schibsted Grotesk", data: font, weight: 700, style: "normal" }] : undefined },
  );
}
