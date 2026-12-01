import { BellRing, Send, TriangleAlert, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Container } from "@/components/ui/Container";

const STEPS: Array<{ time: string; text: string; Icon: LucideIcon }> = [
  { time: "9:00 am", text: "Morning check-in sent", Icon: Send },
  { time: "11:00 am", text: "No reply, so a gentle reminder goes to your parent", Icon: BellRing },
  { time: "1:00 pm", text: "Still nothing: you and your siblings get a WhatsApp alert and an email", Icon: TriangleAlert },
  {
    time: "2:00 pm",
    text: "No one has confirmed: your backup contact (a neighbour or relative nearby) is alerted",
    Icon: Users,
  },
];

export function NoReplyTimeline() {
  return (
    <section aria-labelledby="noreply-heading" className="py-16 md:py-24">
      <Container>
        <h2 id="noreply-heading" className="text-3xl md:text-4xl">
          Silence doesn&apos;t go unnoticed.
        </h2>
        <ol className="mt-12 flex max-w-text flex-col">
          {STEPS.map(({ time, text, Icon }, i) => (
            <li key={time} className="relative flex gap-4 pb-8 last:pb-0">
              {i < STEPS.length - 1 && (
                <span aria-hidden="true" className="absolute top-12 bottom-0 left-6 border-l border-line-300" />
              )}
              <span className="flex size-12 shrink-0 items-center justify-center rounded-pill border-thin border-line-300 bg-paper-0">
                <Icon aria-hidden="true" strokeWidth={1.5} className="size-6 text-green-700" />
              </span>
              <p className="pt-3">
                <strong className="font-semibold text-ink-900">{time}</strong> — {text}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-12 max-w-text rounded-md bg-marigold-100 p-6 text-ink-900">
          If your parent taps &ldquo;Need help&rdquo;, everyone on the list is alerted at once.
        </p>
        <p className="mt-4 text-sm text-ink-700">You choose all of these times.</p>
      </Container>
    </section>
  );
}
