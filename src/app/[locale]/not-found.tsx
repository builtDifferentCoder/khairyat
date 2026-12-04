import { getTranslations } from "next-intl/server";
import { Footer } from "@/components/sections/Footer";
import { Nav } from "@/components/sections/Nav";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

// Copy: TODO(copy) — docs/content.md has no 404 wording; messages/en.json notFound.* is a placeholder for the owner.
export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <>
      <Nav />
      <main id="main" className="bg-bg">
        <Container className="flex flex-col items-start gap-6 py-20 md:py-28">
          <p className="font-mono text-sm text-action-text tabular">{"404"}</p>
          <h1 className="max-w-text text-3xl md:text-4xl">{t("title")}</h1>
          <p className="max-w-text text-lg text-text-muted">{t("body")}</p>
          <ButtonLink href="/">{t("cta")}</ButtonLink>
        </Container>
      </main>
      <Footer />
    </>
  );
}
