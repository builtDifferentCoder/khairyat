import { getTranslations } from "next-intl/server";
import { GhostPattern } from "@/components/club/GhostAvatar";

export default async function Loading() {
  const t = await getTranslations("club.ghost");
  return <main aria-busy="true" aria-label={t("loading")} data-route-skeleton="ghost"
    className="relative isolate flex h-dvh min-h-0 flex-col overflow-hidden bg-ghost-bg text-ghost-ink">
    <GhostPattern />
    <div aria-hidden="true" className="flex shrink-0 items-center justify-between px-4 py-3 lg:px-8 lg:py-4">
      <div className="skeleton-block size-touch rounded-control bg-ghost-surface" />
      <div className="skeleton-block h-8 w-2/5 rounded-control bg-ghost-surface" />
      <div className="skeleton-block size-touch rounded-control bg-ghost-surface" />
    </div>
    <div aria-hidden="true" className="ghost-live-layout mx-auto grid min-h-0 w-full flex-1 gap-3 px-4 pb-4 lg:gap-8 lg:px-8 lg:py-6">
      <div className="grid place-items-center"><div className="ghost-timer skeleton-block rounded-full bg-ghost-surface" /></div>
      <div className="flex min-h-0 flex-col gap-2 overflow-hidden lg:rounded-block lg:border lg:border-ghost-room-closed lg:bg-ghost-surface/75 lg:p-5">
        <div className="skeleton-block h-12 w-4/5 self-start rounded-control bg-ghost-surface" />
        <div className="skeleton-block h-12 w-3/5 self-end rounded-control bg-ghost-surface" />
        <div className="skeleton-block mt-auto h-12 w-full rounded-control bg-ghost-surface" />
      </div>
    </div>
  </main>;
}
