import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { Footer } from "./Footer";
import { Nav } from "./Nav";

type LegalPageProps = { title: string; updated: string; children: ReactNode };

/** Shared layout for the Privacy Policy and Terms: readable width, simple prose styles. */
export function LegalPage({ title, updated, children }: LegalPageProps) {
  return (
    <>
      <Nav />
      <main id="main" className="py-12 md:py-24">
        <Container>
          <article className="legal-prose max-w-text">
            <h1 className="text-3xl md:text-5xl">{title}</h1>
            <p className="mt-4 text-ink-700">Last updated: {updated}</p>
            {children}
          </article>
        </Container>
      </main>
      <Footer />
    </>
  );
}
