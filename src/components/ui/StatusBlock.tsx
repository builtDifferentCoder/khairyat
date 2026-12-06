import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { STATUS_ICON, STATUS_SURFACE, type StatusKind } from "./Status";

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
    <div data-status={status} className={cn("flex flex-col gap-3 rounded-card p-7", STATUS_SURFACE[status])}>
      <p className="font-mono text-sm">{heading}</p>
      <h3 className="flex items-center gap-3 text-block">
        <Icon aria-hidden="true" className="size-6 shrink-0" />
        {label}
      </h3>
      {time && <p className="font-mono text-xl font-bold">{time}</p>}
      {children}
    </div>
  );
}
