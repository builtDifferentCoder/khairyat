import { getTranslations } from "next-intl/server";
import { GhostPattern } from "@/components/club/GhostAvatar";

export default async function Loading() {
  const t = await getTranslations("club.ghost");
  return <main aria-busy="true" aria-label={t("loading")} data-route-skeleton="ghost" className="relative isolate grid min-h-dvh bg-ghost-bg p-5 text-ghost-ink">
    <GhostPattern />
    <div aria-hidden="true" className="mx-auto flex w-full max-w-app flex-col items-center gap-5">
      <div className="skeleton-block h-8 w-2/5 rounded-control bg-ghost-surface" />
      <div className="ghost-timer skeleton-block rounded-full bg-ghost-surface" />
      <div className="skeleton-block h-12 w-4/5 self-start rounded-control bg-ghost-surface" />
      <div className="skeleton-block h-12 w-3/5 self-end rounded-control bg-ghost-surface" />
      <div className="skeleton-block mt-auto h-12 w-full rounded-control bg-ghost-surface" />
    </div>
  </main>;
}
