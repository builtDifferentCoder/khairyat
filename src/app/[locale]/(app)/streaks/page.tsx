import { Suspense } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { requireProfile } from "@/lib/checkin/session";
import { streakTier, tiers } from "@/lib/checkin/streaks";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { Link } from "@/i18n/navigation";

async function Current() {
  const [{ profile }, t, tabs] = await Promise.all([requireProfile(), getTranslations("streaks"), getTranslations("tabs")]);
  const days = profile.current_streak ?? 0;
  const { current, next: following } = streakTier(days);
  const next = days ? following : tiers[0];
  const goal = next ? t(next.key) : t(current.key);
  return <>
    <Link data-primary-action className="app-button inline-flex min-h-control items-center gap-2 self-start rounded-control px-2 font-bold" href="/today">
      <ArrowLeft aria-hidden className="size-5" />{tabs("today")}
    </Link>
    <div className="grid items-start gap-4 md:grid-cols-2 md:gap-6">
      <section className="rounded-card bg-plum p-5 text-on-plum md:p-6">
        <h1 className="font-sans text-sm font-bold text-on-plum-muted">{t("title")}</h1>
        <h2 className="text-3xl">{t(current.key)}</h2>
        <div className="mt-3 flex items-baseline gap-2 font-display text-4xl leading-none font-heavy tabular">
          {next ? days : "1000+"}
          {next && <span className="text-2xl text-on-plum-muted">/ {next.start}</span>}
        </div>
        <progress className="streak-progress mt-3 block h-3 w-full overflow-hidden rounded-full"
          aria-label={t("progress", { name: goal })} max={next?.start ?? 1000} value={Math.min(days, 1000)} />
        <p className="mt-3 text-sm text-on-plum-muted">
          {next && t("goal", { remaining: next.start - days, name: goal }) + " · "}
          {t("best", { days: profile.best_streak ?? days })}
        </p>
      </section>
      <div>
        <ol className="grid gap-1">
          {tiers.map(({ key, start }, index) => {
            const end = tiers[index + 1]?.start;
            const done = end && days >= end;
            const active = days >= start && !done;
            const tone = done ? "bg-ok-soft text-ok-text" : active ? "bg-coral text-on-bright" : "bg-surface-soft text-text-muted";
            return <li key={key} aria-current={active ? "step" : undefined}
              className={`flex items-center justify-between gap-3 rounded-tile px-3 py-2 ${tone}`}>
              <div><strong className="font-display font-heavy">{t(key)}</strong>
                <p className="text-sm">{t("range", { range: end ? start + "–" + (end - 1) : "1000+" })}</p>
              </div>
              {done ? <><Check aria-hidden className="size-5" /><span className="sr-only">{t("done")}</span></>
                : <span className="text-sm font-bold">{t(active ? "now" : "locked")}</span>}
            </li>;
          })}
        </ol>
        <p className="mt-4 text-sm text-text-muted">{t("note")}</p>
      </div>
    </div>
  </>;
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="streaks" />}><Current /></Suspense>;
}
