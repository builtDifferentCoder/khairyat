import { cn } from "@/lib/cn";

export type Status = "ok" | "warn" | "alert";

const dotColour: Record<Status, string> = {
  ok: "bg-status-ok",
  warn: "bg-status-warn",
  alert: "bg-status-alert",
};

type StatusDotProps = {
  status: Status;
  /** Always shown next to the dot, so status is never communicated by colour alone. */
  label: string;
  className?: string;
};

export function StatusDot({ status, label, className }: StatusDotProps) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm text-ink-900", className)} data-status={status}>
      <span aria-hidden="true" className={cn("size-dot shrink-0 rounded-pill", dotColour[status])} />
      {label}
    </span>
  );
}
