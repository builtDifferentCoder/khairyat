import { cn } from "@/lib/cn";

/** A dotless ı with a madder dot in place of the tittle. */
function DottedI() {
  return (
    <span className="relative inline-block leading-none">
      {"ı"}
      <span
        aria-hidden="true"
        className="absolute top-logo-dot-top start-1/2 size-logo-dot -translate-x-1/2 rounded-full bg-accent"
      />
    </span>
  );
}

/**
 * Wordmark: "khairiyat" in Schibsted Grotesk Bold, lowercase, primary colour,
 * with madder dots replacing the dots of the i's. No icon, no emoji.
 * Always rendered LTR, even on RTL pages.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Khairiyat"
      dir="ltr"
      className={cn("inline-flex items-baseline font-sans font-bold leading-none tracking-heading text-primary", className)}
    >
      <span aria-hidden="true" className="inline-flex items-baseline">
        {"kha"}
        <DottedI />
        {"r"}
        <DottedI />
        {"yat"}
      </span>
    </span>
  );
}
