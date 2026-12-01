import { ImageResponse } from "next/og";
import en from "../../messages/en.json";
import { loadGoogleFont } from "@/lib/og-font";
import { tokens } from "@/styles/tokens";

export const alt = en.meta.ogAlt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const { color } = tokens;
const light = (name: keyof typeof color) => color[name].light;

/** Axis 06:00–18:00 mapped onto the image width (minus the 80px margins). */
const AXIS = { start: 80, width: 1040 };
const at = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return AXIS.start + ((h * 60 + m - 360) / 720) * AXIS.width;
};

/** A dotless ı with a madder dot (same construction as the site logo). */
function DottedI({ fontSize }: { fontSize: number }) {
  const dot = Math.round(fontSize * 0.2);
  return (
    <div style={{ display: "flex", position: "relative" }}>
      {"ı"}
      <div
        style={{
          position: "absolute",
          top: Math.round(fontSize * 0.06),
          left: "50%",
          width: dot,
          height: dot,
          marginLeft: -dot / 2,
          borderRadius: dot,
          backgroundColor: light("accent"),
        }}
      />
    </div>
  );
}

function Wordmark({ fontSize }: { fontSize: number }) {
  return (
    <div style={{ display: "flex", fontSize, fontWeight: 700, color: light("primary"), letterSpacing: "-0.02em", lineHeight: 1 }}>
      {"kha"}
      <DottedI fontSize={fontSize} />
      {"r"}
      <DottedI fontSize={fontSize} />
      {"yat"}
    </div>
  );
}

/** Share image (English): white background, wordmark, headline, and the Today timeline. */
export default async function OpengraphImage() {
  const headline = en.hero.title;
  const [sans, mono] = await Promise.all([
    loadGoogleFont("Schibsted Grotesk", 700, `${headline}khaırıyat`),
    loadGoogleFont("IBM Plex Mono", 500, "0123456789:"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: 80,
          backgroundColor: light("bg"),
          fontFamily: sans ? "Schibsted Grotesk" : undefined,
        }}
      >
        <Wordmark fontSize={44} />
        <div
          style={{
            display: "flex",
            marginTop: 56,
            maxWidth: 900,
            fontSize: 64,
            lineHeight: 1.1,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: light("text"),
          }}
        >
          {headline}
        </div>

        {/* Today timeline: axis, 09:00 sent (hollow), 09:12 replied (ok), now line. */}
        <div style={{ display: "flex", position: "absolute", left: 0, top: 470, width: 1200, height: 100 }}>
          <div style={{ position: "absolute", left: AXIS.start, top: 40, width: AXIS.width, height: 1, backgroundColor: light("border-strong") }} />
          <div
            style={{
              position: "absolute",
              left: at("09:00") - 8,
              top: 32,
              width: 16,
              height: 16,
              borderRadius: 16,
              border: `3px solid ${light("primary")}`,
              backgroundColor: light("bg"),
            }}
          />
          <div style={{ position: "absolute", left: at("09:12") + 6, top: 32, width: 16, height: 16, borderRadius: 16, backgroundColor: light("ok") }} />
          <div style={{ position: "absolute", left: at("12:00"), top: 8, width: 3, height: 64, backgroundColor: light("primary") }} />
          {["06:00", "09:12", "12:00", "18:00"].map((time, i, all) => (
            <div
              key={time}
              style={{
                position: "absolute",
                top: 60,
                left: i === all.length - 1 ? at(time) - 64 : time === "09:12" ? at(time) : at(time) + (i === 0 ? 0 : 6),
                fontSize: 22,
                fontFamily: mono ? "IBM Plex Mono" : undefined,
                color: time === "09:12" ? light("text") : light("text-subtle"),
              }}
            >
              {time}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        ...(sans ? [{ name: "Schibsted Grotesk", data: sans, weight: 700 as const, style: "normal" as const }] : []),
        ...(mono ? [{ name: "IBM Plex Mono", data: mono, weight: 500 as const, style: "normal" as const }] : []),
      ],
    },
  );
}
