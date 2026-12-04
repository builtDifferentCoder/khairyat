import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { STATUS_ICON, type StatusKind } from "./Status";

const PANEL: Record<StatusKind, string> = {
  ok: "bg-ok text-text-on-ok",
  warn: "bg-warn-bg text-text-on-warning",
  alert: "bg-alert text-text-on-color",
  pending: "bg-indigo text-text-on-color",
};

type StatusBlockProps = {
  heading: string;
  status: StatusKind;
  label: string;
  time?: string | null;
  children?: ReactNode;
};

export function StatusBlock({ heading, status, label, time, children }: StatusBlockProps) {
  const Icon = STATUS_ICON[status];
  return (
    <div data-status={status} className={cn("flex flex-col gap-3 p-7", PANEL[status])}>
      <p className="font-mono text-sm">{heading}</p>
      <h3 className="flex items-center gap-3 text-3xl">
        <Icon aria-hidden="true" className="size-10 shrink-0" />
        {label}
      </h3>
      {time && <p className="font-mono text-xl font-bold">{time}</p>}
      {children}
    </div>
  );
}
