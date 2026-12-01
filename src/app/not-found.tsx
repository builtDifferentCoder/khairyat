import type { Metadata } from "next";
import { Footer } from "@/components/sections/Footer";
import { Nav } from "@/components/sections/Nav";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "Page not found — Khairiyat",
  robots: { index: false },
};

// TODO(copy): docs/content.md has no 404 copy; this is a placeholder for the owner to confirm.
export default function NotFound() {
  return (
    <>
      <Nav />
      <main id="main" className="py-24">
        <Container className="flex flex-col items-start gap-6">
          <p className="text-sm font-medium text-ink-700">404</p>
          <h1 className="text-3xl md:text-5xl">We couldn&apos;t find that page.</h1>
          <p className="max-w-text text-lg">The link may be old, or the address may have a typo.</p>
          <ButtonLink href="/">Go to the home page</ButtonLink>
        </Container>
      </main>
      <Footer />
    </>
  );
}
