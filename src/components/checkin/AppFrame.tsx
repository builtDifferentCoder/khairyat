import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AppTabs, type AppTab } from "@/components/ui/AppTabs";
import { Logo } from "@/components/ui/Logo";
import { BrandIcon } from "@/components/ui/Wordmark";
import { Link } from "@/i18n/navigation";
import { getWatchList } from "@/lib/checkin/store";
import { showClubNavigation } from "@/lib/club/data";
import { cn } from "@/lib/cn";
import { DonateCard } from "./DonateCard";

const appLinks = { today: "/today", people: "/people", lookingOut: "/looking-out-for", settings: "/settings" } as const;

export async function AppFrame({ active, warm, children }: {
  active: AppTab;
  warm?: boolean;
  children: ReactNode;
}) {
  const [t, watched, clubEnabled] = await Promise.all([getTranslations("nav"), getWatchList(), showClubNavigation()]);
  const links = clubEnabled || active === "club" ? { ...appLinks, club: "/club" } : appLinks;
  const attention = watched.filter(({ status, resolved_at }) => status === "missed" && !resolved_at).length;
  return (
    <div className={cn("flex min-h-dvh flex-col md:flex-row md:bg-bg-warm", warm && "bg-bg-warm",
      active === "club" && "h-dvh overflow-hidden md:h-auto md:overflow-visible")}>
      <aside className="hidden shrink-0 flex-col gap-5 border-e border-border bg-surface px-3 py-6 md:flex md:w-app-rail lg:w-app-sidebar lg:px-4">
        <Link href="/today" aria-label={t("brand")} className="app-button flex min-h-control items-center justify-center rounded-control px-2 lg:justify-start">
          <BrandIcon className="lg:hidden" />
          <span className="hidden lg:inline-flex"><Logo /></span>
        </Link>
        <AppTabs sidebar active={active} links={links} attention={attention} />
        <div className="mt-auto hidden lg:block"><DonateCard sidebar /></div>
      </aside>
      <main id="main" data-app-content data-app-scroll={active === "club" || undefined}
        className={cn("mx-auto flex w-full min-w-0 max-w-app flex-1 flex-col gap-5 px-5 py-6 md:gap-6 md:px-6 md:py-8 lg:px-8",
          active === "club" ? "min-h-0 overflow-y-auto md:max-w-content md:overflow-visible" : "md:max-w-dashboard")}>
        {children}
      </main>
      <div className={cn("md:hidden", active === "club" && "club-mobile-nav shrink-0 bg-bg")}>
        <AppTabs active={active} links={links} attention={attention} />
      </div>
    </div>
  );
}
