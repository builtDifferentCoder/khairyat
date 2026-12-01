import { Container } from "@/components/ui/Container";

const STEPS = [
  {
    title: "Add your parent.",
    body: "Enter their WhatsApp number and pick a time and language. Takes two minutes.",
  },
  {
    title: "They tap one button.",
    body: "Each morning they get a short message in Urdu, Hindi, Punjabi or English. One tap: “I’m fine.”",
  },
  {
    title: "You get peace, or a heads-up.",
    body: "See a green tick every day. If there’s no reply, we remind them, then alert you and your siblings.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="py-16 md:py-24">
      <Container>
        <h2 id="how-heading" className="text-3xl md:text-4xl">
          How it works
        </h2>
        <ol className="relative mt-12 grid gap-8 md:grid-cols-3 md:gap-12">
          {/* Connector line: vertical on mobile, horizontal on desktop. */}
          <span
            aria-hidden="true"
            className="absolute top-6 bottom-6 left-6 border-l border-line-300 md:top-6 md:right-6 md:bottom-auto md:left-6 md:border-t md:border-l-0"
          />
          {STEPS.map((step, i) => (
            <li key={step.title} className="relative flex gap-4 md:flex-col md:gap-6">
              <span
                aria-hidden="true"
                className="flex size-12 shrink-0 items-center justify-center rounded-pill bg-green-700 font-display text-xl font-semibold text-paper-0"
              >
                {i + 1}
              </span>
              <p className="max-w-text">
                <span className="sr-only">Step {i + 1}: </span>
                <strong className="block font-semibold text-ink-900">{step.title}</strong> {step.body}
              </p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
