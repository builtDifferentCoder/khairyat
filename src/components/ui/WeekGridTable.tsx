import { cn } from "@/lib/cn";
import { STATUS_DOT, type StatusKind } from "./Status";

export type WeekCell = {
  key: string;
  /** Short day name, shown in mono (Mon). */
  day: string;
  status: StatusKind;
  /** Always shown: status is never colour alone. */
  label: string;
  /** Mono time, e.g. "09:12". */
  time?: string | null;
};

type WeekGridTableProps = {
  cells: ReadonlyArray<WeekCell>;
  /** e.g. "7/7 replied", shown in mono at the end. */
  summary: string;
  /** Accessible name for the list of days. */
  label?: string;
  className?: string;
};

/**
 * The week grid (DESIGN.md signature component 2): 7 bordered cells (radius none),
 * mono day, status dot + word + mono time, and the summary at the end.
 * Used on the landing page and on the dashboard.
 */
export function WeekGridTable({ cells, summary, label, className }: WeekGridTableProps) {
  return (
    <div className={cn("flex flex-col border border-border bg-surface md:flex-row", className)}>
      <ul aria-label={label} className="grid flex-1 grid-cols-1 md:grid-cols-7">
        {cells.map(({ key, day, status, label: word, time }) => (
          <li
            key={key}
            data-status={status}
            className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 md:flex-col md:items-start md:border-e md:border-b-0 md:py-4"
          >
            <span className="w-10 font-mono text-sm text-text-muted">{day}</span>
            <span className="flex flex-1 items-center gap-2 md:flex-col md:items-start">
              <span className="flex items-center gap-2 text-sm text-text">
                <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[status])} />
                {word}
              </span>
              {time && <span className="font-mono text-sm text-text tabular">{time}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex items-center px-4 py-4 font-mono text-lg font-medium text-text md:px-6">{summary}</p>
    </div>
  );
}
