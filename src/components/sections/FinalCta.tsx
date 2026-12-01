import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

export function FinalCta() {
  return (
    <section aria-labelledby="final-heading" className="bg-paper-100 py-16 md:py-24">
      <Container className="flex flex-col items-start gap-6 md:items-center md:text-center">
        <h2 id="final-heading" className="text-3xl md:text-4xl">
          Tomorrow morning, know they&apos;re okay.
        </h2>
        <ButtonLink href="#waitlist">Join the waitlist</ButtonLink>
      </Container>
    </section>
  );
}
