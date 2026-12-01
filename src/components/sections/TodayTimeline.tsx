import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

const START = 6 * 60;
const END = 18 * 60;
const HOURS = ["06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00"];

/** Position of a time on the 06:00–18:00 axis, as a percentage. */
export function axisPercent(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return ((h * 60 + m - START) / (END - START)) * 100;
}

/** The "now" line: a quiet moment after the reply. */
const NOW = "12:00";

type Marker = { time: string; text: string; kind: "sent" | "replied" };

function Dot({ kind, className }: { kind: Marker["kind"]; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block size-3 rounded-full",
        kind === "sent" ? "border-2 border-primary bg-bg" : "bg-ok",
        className,
      )}
    />
  );
}

/**
 * Hero visual (DESIGN.md Signature components 1): today's check-in on a 06:00–18:00 axis.
 * The 09:12 reply appears once on load (off with reduced motion).
 * Times are always shown left-to-right, so the axis is LTR even on RTL pages.
 */
export function TodayTimeline() {
  const t = useTranslations("hero.timeline");
  const markers: Marker[] = [
    { time: "09:00", text: t("sent"), kind: "sent" },
    { time: "09:12", text: t("replied"), kind: "replied" },
  ];

  return (
    <figure className="flex flex-col gap-4">
      <p className="text-sm font-medium text-text-muted">{t("axis")}</p>

      {/* Desktop: horizontal axis. */}
      <div className="relative hidden md:block" dir="ltr">
        {/* Marker 1 label, above the axis. */}
        <div className="relative h-12">
          <p className="absolute bottom-2 flex items-baseline gap-2" style={{ insetInlineStart: `${axisPercent("09:00")}%` }}>
            <span className="font-mono text-sm text-text tabular">{markers[0].time}</span>
            <span className="text-sm text-text-muted">{markers[0].text}</span>
          </p>
        </div>
        {/* The axis line, dots and the "now" line. */}
        <div className="relative h-6">
          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-border-strong" />
          {markers.map((m) => (
            <span
              key={m.time}
              className={cn("absolute top-1/2 -translate-x-1/2 -translate-y-1/2", m.kind === "replied" && "animate-reply")}
              style={{ insetInlineStart: `${axisPercent(m.time)}%` }}
            >
              <Dot kind={m.kind} />
            </span>
          ))}
          <span
            aria-hidden="true"
            className="absolute -top-12 -bottom-10 border-s-2 border-primary"
            style={{ insetInlineStart: `${axisPercent(NOW)}%` }}
          />
        </div>
        {/* Marker 2 label, below the axis. */}
        <div className="relative h-10">
          <p
            className="absolute top-2 flex animate-reply items-baseline gap-2"
            style={{ insetInlineStart: `${axisPercent("09:12")}%` }}
          >
            <span className="font-mono text-sm text-text tabular">{markers[1].time}</span>
            <span className="text-sm font-medium text-text">{markers[1].text}</span>
          </p>
        </div>
        {/* Hour labels. */}
        <div aria-hidden="true" className="relative h-6">
          {HOURS.map((h, i) => (
            <span
              key={h}
              className={cn(
                "absolute top-2 font-mono text-xs text-text-subtle tabular",
                i === 0 ? "" : i === HOURS.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
              )}
              style={{ insetInlineStart: `${axisPercent(h)}%` }}
            >
              {h}
            </span>
          ))}
        </div>
      </div>

      {/* Mobile: vertical axis. */}
      <ol className="relative flex flex-col md:hidden">
        <span aria-hidden="true" className="absolute inset-y-2 start-20 ms-1 border-s border-border-strong" />
        {[...new Set([...HOURS, ...markers.map((m) => m.time)])].sort().map((time) => {
          const marker = markers.find((m) => m.time === time);
          const isNow = time === NOW;
          return (
            <li
              key={time}
              aria-hidden={marker ? undefined : true}
              className={cn("relative flex items-center gap-4", marker ? "py-2" : "py-1", marker?.kind === "replied" && "animate-reply")}
            >
              <span
                className={cn(
                  "w-16 shrink-0 font-mono tabular",
                  marker ? "text-sm text-text" : "text-xs text-text-subtle",
                )}
              >
                {time}
              </span>
              <span className="relative flex w-2 justify-center">
                {marker ? (
                  <Dot kind={marker.kind} />
                ) : isNow ? (
                  <span className="block w-6 border-t-2 border-primary" />
                ) : (
                  <span className="block w-2 border-t border-border-strong" />
                )}
              </span>
              {marker && (
                <span className={cn("text-sm", marker.kind === "replied" ? "font-medium text-text" : "text-text-muted")}>
                  {marker.text}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <figcaption className="text-sm text-text-muted">{t("caption")}</figcaption>
    </figure>
  );
}
