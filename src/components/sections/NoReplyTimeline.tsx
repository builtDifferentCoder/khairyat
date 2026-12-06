import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/cn";

const STEPS = [
  { time: "09:00", key: "sent", tint: "bg-plum-raised" },
  { time: "11:00", key: "reminder", tint: "bg-plum-raised" },
  { time: "13:00", key: "alert", tint: "bg-sun font-semibold text-on-bright" },
  { time: "14:00", key: "backup", tint: "bg-coral font-semibold text-on-bright" },
] as const;

export function NoReplyTimeline() {
  const t = useTranslations("noReply");
  return (
    <section id="no-reply" aria-labelledby="no-reply-heading" className="bg-bg-warm pb-16 md:pb-24">
      <Container>
        <div className="escalation-layout grid gap-8 rounded-block bg-plum p-6 text-on-plum lg:gap-12 lg:p-14">
          <div>
            <h2 id="no-reply-heading" className="text-3xl lg:text-feature-title">{t("title")}</h2>
            <p className="mt-space-18px text-lg text-on-plum-muted">{t("note")}{" "}{t("small")}</p>
          </div>
          <ol className="flex flex-col gap-space-10px">
            {STEPS.map(({ time, key, tint }) => (
              <li key={time} className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 rounded-badge px-5 py-4 text-md md:flex-nowrap", tint)}>
                <time className="min-w-timeline-time font-mono text-xl font-heavy">{time}</time>
                <p>{t(`steps.${key}`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
