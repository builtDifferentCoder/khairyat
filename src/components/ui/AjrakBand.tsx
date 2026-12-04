import { useId } from "react";
import { cn } from "@/lib/cn";

const HEIGHT = { small: "h-band-small", medium: "h-band", large: "h-band-large", hero: "h-band-large md:h-hero-band", login: "h-band-large md:h-login-band", error: "h-16" };

type AjrakBandProps = {
  variant?: "dark" | "indigo";
  height?: keyof typeof HEIGHT;
};

export function AjrakBand({ variant = "dark", height = "medium" }: AjrakBandProps) {
  const id = useId();
  const indigo = variant === "indigo";
  return (
    <svg aria-hidden="true" className={cn("block w-full", HEIGHT[height])}>
      <defs>
        <pattern id={id} width="40" height="40" patternUnits="userSpaceOnUse" patternTransform={height === "hero" || height === "login" ? "scale(2)" : height === "error" ? "scale(1.6)" : undefined}>
          <rect width="40" height="40" className={indigo ? "fill-indigo" : "fill-pattern-ink"} />
          <rect x="8" y="8" width="24" height="24" transform="rotate(45 20 20)" className={indigo ? "fill-pattern-ink" : "fill-brand"} />
          <rect x="14" y="14" width="12" height="12" transform="rotate(45 20 20)" className={indigo ? "fill-brand" : "fill-indigo"} />
          <circle cx="20" cy="20" r="3" className="fill-text-on-color" />
          <g className="fill-text-on-color">
            <circle cx="0" cy="0" r="2.5" />
            <circle cx="40" cy="0" r="2.5" />
            <circle cx="0" cy="40" r="2.5" />
            <circle cx="40" cy="40" r="2.5" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
