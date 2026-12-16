import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";
import { FoundationHeader } from "@/components/sections/FoundationHeader";
import { WebsiteFooter } from "@/components/sections/WebsiteFooter";
import { Container } from "@/components/ui/Container";
import { TextLink } from "@/components/ui/TextLink";
import { CONTACT_EMAIL } from "@/lib/site";

const sections = {
  privacy: ["data", "use", "club", "providers", "cookies", "control"],
  terms: ["checkins", "contacts", "club", "control", "emergency"],
} as const;

async function RequestBoundary() {
  await connection();
  return null;
}

export async function LegalPage({ kind }: { kind: keyof typeof sections }) {
  const t = await getTranslations("legal");
  return (
    <>
      <FoundationHeader />
      <main id="main">
        <Container className="py-10 md:py-16">
          <article className="legal-copy mx-auto flex max-w-closing flex-col gap-6">
            <h1 className="text-app-title tracking-heading md:text-page">{t(`${kind}.title`)}</h1>
            <p className="text-lg text-text-muted">{t(`${kind}.intro`)}</p>
            {sections[kind].map((section) => (
              <section key={section} className="flex flex-col gap-2 border-t border-border pt-5">
                <h2 className="text-2xl">{t(`${kind}.${section}.title`)}</h2>
                <p className="text-text-muted">{t(`${kind}.${section}.body`)}</p>
              </section>
            ))}
            <p className="text-text-muted">{t("contact")} <TextLink data-primary-action href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink></p>
          </article>
        </Container>
      </main>
      <WebsiteFooter />
      <Suspense fallback={null}><RequestBoundary /></Suspense>
    </>
  );
}
