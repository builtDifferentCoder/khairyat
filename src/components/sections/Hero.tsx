import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { PhoneMockup } from "./PhoneMockup";

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="py-12 md:py-24">
      <Container className="grid items-center gap-12 lg:grid-cols-2">
        <div className="flex flex-col items-start gap-6">
          <h1 id="hero-heading" className="text-3xl md:text-5xl">
            Know Ammi and Abbu are okay. Every single morning.
          </h1>
          <p className="max-w-text text-lg md:text-xl">
            Every morning your parent gets one WhatsApp message. One tap says they&apos;re fine. If they don&apos;t
            reply, you&apos;ll know within hours, not days.
          </p>
          <div className="flex flex-col items-start gap-3">
            <ButtonLink href="#waitlist">Join the waitlist</ButtonLink>
            <p className="text-sm text-ink-700">Free for 7 days. No app for your parent to install.</p>
          </div>
          <p lang="ur" dir="rtl" className="text-xl text-ink-900">
            خیریت سے ہیں؟ — بس ایک پیغام، ہر صبح۔
          </p>
        </div>
        <PhoneMockup />
      </Container>
    </section>
  );
}
