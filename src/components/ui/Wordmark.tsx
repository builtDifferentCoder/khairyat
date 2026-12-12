import { cn } from "@/lib/cn";

export function Wordmark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-space-10px font-display text-2xl font-heavy lowercase", className)}>
      <span aria-hidden="true" className="relative size-sun-mark shrink-0 overflow-hidden rounded-full bg-sun-shade">
        <span className="absolute inset-mark-inset end-sun-cut bottom-sun-cut rounded-full bg-sun" />
      </span>
      {name}
    </span>
  );
}
