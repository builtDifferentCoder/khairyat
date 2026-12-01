import Link from "next/link";
import { Accordion, type AccordionItem } from "@/components/ui/Accordion";
import { Container } from "@/components/ui/Container";

const ITEMS: AccordionItem[] = [
  {
    id: "smartphone",
    question: "Does my parent need a smartphone?",
    answer:
      "They need WhatsApp. If they can reply to a family group, they can use Khairiyat. A voice-note version is coming for parents who don’t read.",
  },
  { id: "languages", question: "What languages?", answer: "Urdu and English at launch. Hindi and Punjabi soon." },
  {
    id: "emergency",
    question: "Is this an emergency service?",
    answer:
      "No. Khairiyat tells you when your parent hasn’t replied. It does not call emergency services or a doctor. In an emergency, call 1122 (Pakistan) or your local emergency number.",
  },
  {
    id: "forgets",
    question: "What if my parent forgets one morning?",
    answer:
      "They get a gentle reminder first. You’re only alerted if they still haven’t replied by the time you chose.",
  },
  {
    id: "siblings",
    question: "Can my siblings join?",
    answer: "Yes. On the Family plan, up to 5 people get alerts and see the weekly summary.",
  },
  {
    id: "data",
    question: "What do you do with our data?",
    answer: (
      <>
        We store only names, phone numbers and check-in replies. We never sell data or send marketing to your parent.
        See our{" "}
        <Link href="/privacy" className="font-medium text-green-700 underline">
          Privacy Policy
        </Link>
        .
      </>
    ),
  },
  {
    id: "cancel",
    question: "Can I cancel?",
    answer: "Anytime, from your account. Your parent stops getting messages the same day.",
  },
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="py-16 md:py-24">
      <Container>
        <h2 id="faq-heading" className="text-3xl md:text-4xl">
          FAQ
        </h2>
        <Accordion items={ITEMS} className="mt-8 max-w-text" />
      </Container>
    </section>
  );
}
