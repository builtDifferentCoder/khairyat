"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type AccordionItem = { id: string; question: string; answer: ReactNode };

type AccordionProps = {
  items: ReadonlyArray<AccordionItem>;
  /** Ids of items open on first render. */
  defaultOpen?: ReadonlyArray<string>;
  className?: string;
};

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
    <div className={cn("divide-y divide-line-200 border-y border-line-200", className)}>
      {items.map((item) => {
        const isOpen = open.has(item.id);
        const buttonId = `${baseId}-${item.id}-button`;
        const panelId = `${baseId}-${item.id}-panel`;
        return (
          <div key={item.id}>
            <h3 className="font-body text-lg font-semibold">
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                className="flex w-full items-center justify-between gap-4 py-6 text-left text-ink-900"
              >
                {item.question}
                <ChevronDown
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className={cn(
                    "size-6 shrink-0 text-green-700 transition-transform duration-base ease-standard",
                    isOpen && "rotate-180",
                  )}
                />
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
                <div className="max-w-text pb-6 text-ink-700">{item.answer}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
