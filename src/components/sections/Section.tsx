import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/cn";

type SectionProps = {
  id?: string;
  /** Mono section number, e.g. "01". */
  number?: string;
  /** Short label next to the number, e.g. "How it works". */
  label?: string;
  /** Main heading. Without one, the label is the heading. */
  title?: string;
  /** Alternate bg-subtle band. */
  band?: boolean;
  children: ReactNode;
  className?: string;
};

/**
 * A page section: separated by a full-width hairline with the mono section
 * number sitting on it (DESIGN.md Layout). No cards, no eyebrow pills.
 */
export function Section({ id, number, label, title, band = false, children, className }: SectionProps) {
  const headingId = id ? `${id}-heading` : undefined;
  const surface = band ? "bg-bg-subtle" : "bg-bg";
  return (
    <section id={id} aria-labelledby={headingId} className={cn("border-t border-border", surface)}>
      <Container className={cn("pb-16 md:pb-28", className)}>
        {number && label ? (
          <div className={cn("-mt-3 mb-10 flex w-fit items-center gap-3 pe-3 md:mb-16", surface)}>
            <span className="font-mono text-sm text-action-text tabular">{number}</span>
            {title ? (
              <p className="text-sm font-medium text-text-muted">{label}</p>
            ) : (
              <h2 id={headingId} className="text-sm font-medium tracking-normal text-text-muted">
                {label}
              </h2>
            )}
          </div>
        ) : (
          <div className="pt-16 md:pt-28" />
        )}
        {title && (
          <h2 id={headingId} className="mb-10 max-w-text text-3xl md:mb-12">
            {title}
          </h2>
        )}
        {children}
      </Container>
    </section>
  );
}
