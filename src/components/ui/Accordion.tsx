"use client";

import { Minus, Plus } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type AccordionItem = { id: string; question: string; answer: ReactNode };

type AccordionProps = {
  items: ReadonlyArray<AccordionItem>;
  /** Ids of items open on first render. */
  defaultOpen?: ReadonlyArray<string>;
  className?: string;
};

/** Hairline dividers, +/– on the end side, no boxes. */
export function Accordion({ items, defaultOpen = [], className }: AccordionProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(defaultOpen));
  const baseId = useId();

  function toggle(id: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className={cn("divide-y divide-border border-y border-border", className)}>
      {items.map((item) => {
        const isOpen = open.has(item.id);
        const buttonId = `${baseId}-${item.id}-button`;
        const panelId = `${baseId}-${item.id}-panel`;
        const Icon = isOpen ? Minus : Plus;
        return (
          <div key={item.id}>
            <h3 className="text-lg font-semibold tracking-normal">
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                className="flex w-full items-center justify-between gap-4 py-5 text-start text-text hover:text-action-text"
              >
                {item.question}
                <Icon aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0 text-action-text" />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              data-open={isOpen}
              inert={!isOpen}
              className="accordion-panel"
            >
              <div className="overflow-hidden">
                <div className="max-w-text pb-5 text-text-muted">{item.answer}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
