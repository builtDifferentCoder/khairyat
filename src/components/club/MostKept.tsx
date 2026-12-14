import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { ghostDisplay } from "@/lib/club/fonts";
import type { Leaderboard } from "@/lib/club/leaderboard";
import { countryName } from "@/lib/club/model";
import { GhostAvatar, GhostPattern } from "./GhostAvatar";

export function BoardSkeleton({ compact = false }: { compact?: boolean }) {
  return <div data-route-skeleton="club-board" aria-hidden="true" aria-busy="true"
    className="grid min-w-0 gap-2 rounded-block bg-ghost-bg p-4">
    <div className="skeleton-block mb-2 h-8 w-1/2 rounded-control bg-ghost-surface" />
    {Array.from({ length: compact ? 5 : 6 }, (_, index) =>
      <div className="skeleton-block h-12 w-full rounded-control bg-ghost-surface" key={index} />)}
  </div>;
}

export async function MostKept({ board, compact = false }: { board: Leaderboard | null; compact?: boolean }) {
  const [t, club] = await Promise.all([getTranslations("club.board"), getTranslations("club")]);
  const members = board?.members ?? [];
  const leaders = members.slice(0, 5);
  const mine = members.find(({ self }) => self);
  const rows = compact ? [...leaders, ...(mine && !leaders.includes(mine) ? [mine] : [])] : members;
  const heading = compact ? <h2 className="club-display text-2xl">
    <Link href="/club/leaderboard" prefetch={null} className="app-button inline-flex min-h-control items-center rounded-control">{t("title")}</Link>
  </h2> : <h1 className="club-display text-app-heading">{t("title")}</h1>;
  return (
    <section className={`ghost-room-scope relative isolate grid min-w-0 content-start gap-3 overflow-hidden rounded-block bg-ghost-bg text-ghost-ink
      ${compact ? "p-4" : "w-full max-w-content shrink-0 p-5 sm:p-6"} ${ghostDisplay.variable}`} data-clear-state={!rows.length || undefined}>
      <GhostPattern />
      {compact ? <div className="flex flex-wrap items-baseline justify-between gap-2">{heading}<p className="text-sm text-ghost-muted">{t("resets")}</p></div> : <>
        <div className="flex min-w-0 items-center justify-between gap-2">
          <p className="club-display text-sm font-bold uppercase tracking-wide text-ghost-mint">{t("week")}</p>
          <ButtonLink href="/club" variant="surface" className="ghost-control club-icon-button size-touch shrink-0"
            aria-label={club("ghost.back")} data-primary-action><ArrowLeft aria-hidden="true" className="size-5 shrink-0" /></ButtonLink>
        </div>
        {heading}
        <p className="text-ghost-muted">{t("description", { count: board?.badges ?? 0 })}</p>
      </>}
      {rows.length ? <ol aria-label={t("title")} className="grid min-w-0 gap-2">
        {rows.map((member) => <li key={member.public_id} className={`flex min-w-0 items-center gap-2 rounded-control border bg-ghost-surface px-3 py-2
          ${member.self ? "border-ghost-mint" : "border-transparent"}`}>
          <span className={`club-display grid h-8 min-w-8 shrink-0 place-items-center rounded-control px-2 text-sm font-bold ${member.rank === 1 ? "bg-ghost-mint text-ghost-bg" : "bg-ghost-room-closed"}`}>
            {member.rank}
          </span>
          <GhostAvatar letter={member.letter} variant={member.glowing ? "glowing" : "default"}
            className={`ghost-visitor text-md ${member.rank === 1 ? "club-top-avatar" : ""}`} />
          <span className="min-w-0 flex-1 wrap-anywhere"><strong className="block">{member.self ? t("you", { letter: member.letter }) : member.letter}</strong>
            <span className="block text-sm text-ghost-muted">{countryName(member.country_code) ?? club("somewhere")}</span>
          </span>
          <span className="club-display shrink-0 text-lg tabular-nums" aria-label={t("keptCount", { count: member.kept_count })}>{member.kept_count}</span>
        </li>)}
      </ol> : <p className="text-ghost-muted">{board ? club("empty") : club("status.unavailable")}</p>}
      {!compact && <p className="text-sm text-ghost-muted">{t("privacy")}</p>}
    </section>
  );
}
