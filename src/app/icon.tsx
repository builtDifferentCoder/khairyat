import { ImageResponse } from "next/og";
import { loadFraunces } from "@/lib/og-font";
import { tokens } from "@/styles/tokens";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Wordmark favicon: a Fraunces "K" on brand green. */
export default async function Icon() {
  const font = await loadFraunces("K");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 14,
          backgroundColor: tokens.color.green["700"],
          color: tokens.color.paper["0"],
          fontSize: 46,
          fontWeight: 600,
          fontFamily: font ? "Fraunces" : undefined,
        }}
      >
        K
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Fraunces", data: font, weight: 600, style: "normal" }] : undefined },
  );
}
