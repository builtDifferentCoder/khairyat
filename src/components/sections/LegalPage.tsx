import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { Footer } from "./Footer";
import { Nav } from "./Nav";

/** Shared layout for the Privacy Policy and Terms: left-anchored, readable width, hairline sections. */
export async function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  const t = await getTranslations("legal");
  return (
    <>
      <Nav />
      <main id="main" className="bg-bg">
        <Container className="py-12 md:py-20">
          <article className="legal-prose max-w-text">
            <h1 className="text-3xl md:text-4xl">{title}</h1>
            <p className="mt-4 font-mono text-sm text-text-muted">{t("updated", { date: t("date") })}</p>
            {children}
          </article>
        </Container>
      </main>
      <Footer />
    </>
  );
}
