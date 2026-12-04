import { cn } from "@/lib/cn";

export function Wordmark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline font-display text-2xl tracking-wordmark", className)}>
      {name}<span aria-hidden="true" className="text-brand-dot">{"."}</span>
    </span>
  );
}
