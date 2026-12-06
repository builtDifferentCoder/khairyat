import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function AdminTable({ label, columns, children, wide }: {
  label: string;
  columns: readonly string[];
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div tabIndex={0} role="region" aria-label={label} className="overflow-x-auto rule-block rounded-card border-border bg-surface">
      <table aria-label={label} className={cn("w-full text-start text-md", wide && "min-w-table")}>
        <thead className="border-b border-border bg-bg-warm">
          <tr>{columns.map((column) => <th key={column} scope="col" className="px-5 py-3 text-start">{column}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}
