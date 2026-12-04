import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/cn";

type SectionProps = {
  id: string;
  title: string;
  band?: boolean;
  children: ReactNode;
  className?: string;
  headingClassName?: string;
};

export function Section({ id, title, band, children, className, headingClassName }: SectionProps) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className={cn("border-t-4 border-border-strong", band && "bg-bg-subtle")}>
      <Container className={cn("py-16 md:py-24", className)}>
        <h2 id={headingId} className={cn("mb-8 text-3xl md:text-4xl", headingClassName)}>{title}</h2>
        {children}
      </Container>
    </section>
  );
}
