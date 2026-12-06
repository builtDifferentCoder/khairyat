import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** A small tinted chip (radius.sm, sentence case). Never a pill eyebrow above a headline. */
export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-tile bg-surface-soft px-2 py-1 text-sm font-medium text-action-text",
        className,
      )}
      {...props}
    />
  );
}
