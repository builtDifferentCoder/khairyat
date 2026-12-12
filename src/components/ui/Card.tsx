import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** Surface with a hairline border. No shadow (DESIGN.md Hard bans). */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rule-control rounded-card border-border bg-surface p-6", className)} {...props} />;
}
