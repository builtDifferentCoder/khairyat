import { cn } from "@/lib/cn";

export type StatusKind = "ok" | "warn" | "alert" | "pending";

/** Dot classes per status, shared with the week grid. */
export const STATUS_DOT: Record<StatusKind, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  alert: "bg-alert",
  pending: "border border-border-strong bg-transparent",
};

type StatusProps = {
  status: StatusKind;
  /** Always shown: status is never colour alone. */
  label: string;
  /** Optional time, shown in mono, e.g. "09:12". */
  time?: string;
  className?: string;
};

/** 8px dot + word + mono time, e.g. "● Replied 09:12". */
export function Status({ status, label, time, className }: StatusProps) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm text-text", className)} data-status={status}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[status])} />
      <span>{label}</span>
      {time && <span className="font-mono tabular text-text-muted">{time}</span>}
    </span>
  );
}
