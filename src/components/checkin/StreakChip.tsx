import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { streakTier } from "@/lib/checkin/streaks";
import { StreakCelebration } from "./StreakCelebration";

export async function StreakChip({ days, event }: { days: number; event?: string }) {
  if (!days) return null;
  const t = await getTranslations("streaks");
  const { current, next, promoted } = streakTier(days);
  const name = t(current.key);
  return <div className="flex flex-wrap items-center justify-end gap-2">
    {event && promoted && <StreakCelebration event={event} message={t("celebrate", { tier: current.key, name })} />}
    <Link href="/streaks" className="app-button inline-flex min-h-control items-center gap-2 rounded-full bg-surface-soft px-4 text-sm font-bold text-action-text">
      {next ? days + "/" + next.start : "1000+"} · {name}<ArrowRight aria-hidden className="size-4" />
    </Link>
  </div>;
}
