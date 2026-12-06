import { ImageResponse } from "next/og";
import { tokens } from "@/styles/tokens";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  const { color, radius } = tokens;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", overflow: "hidden", borderRadius: radius.full, backgroundColor: color["sun-shade"].light }}>
      <span style={{ position: "absolute", top: -6, left: -6, width: 60, height: 60, borderRadius: radius.full, backgroundColor: color.sun.light }} />
    </div>,
    size,
  );
}
