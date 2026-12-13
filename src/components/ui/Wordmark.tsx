import { cn } from "@/lib/cn";
import { wordmark } from "@/lib/fonts";

/** The supplied brand SVG geometry, with colours set by the page theme. */
export function BrandIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 100 100" className={cn("block size-8 shrink-0", className)}>
      <rect className="fill-brand-ink" width="100" height="100" rx="24" />
      <path className="stroke-brand-paper" d="M33 20v60 M36 60l30-27 M47 52l22 28" fill="none" strokeWidth="13" strokeLinecap="round" />
      <circle className="fill-sun" cx="74" cy="26" r="11" />
    </svg>
  );
}

export function Wordmark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-2xl lowercase leading-tight text-brand-ink", wordmark.className, className)}>
      <BrandIcon />
      {name}
    </span>
  );
}
