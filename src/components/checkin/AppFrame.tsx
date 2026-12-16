import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { AppTabs } from "@/components/ui/AppTabs";
import { Logo } from "@/components/ui/Logo";
import { BrandIcon } from "@/components/ui/Wordmark";
import { Link } from "@/i18n/navigation";
import { DonateCard } from "./DonateCard";
import { ownerAccount } from "@/lib/auth/owner";
import { AccountMenu } from "./AccountMenu";
import { InboxBadge } from "./InboxBadge";
import { AppViewport } from "./AppViewport";

async function OwnerMenu({ sidebar = false }: { sidebar?: boolean }) {
  const owner = await ownerAccount();
  return owner && <AccountMenu sidebar={sidebar} name={owner.name} username={owner.username} />;
}

const links = { today: "/today", people: "/people", inbox: "/inbox", club: "/club" } as const;

export async function AppFrame({ children }: { children: ReactNode }) {
  const t = await getTranslations("nav");
  return (
    <div data-app-shell className="app-shell flex h-dvh min-h-dvh flex-col overflow-hidden md:h-auto md:flex-row md:overflow-visible md:bg-bg-warm">
      <aside className="hidden shrink-0 flex-col gap-5 border-e border-border bg-surface px-3 py-6 md:sticky md:top-0 md:flex md:min-h-dvh md:w-app-rail md:self-start lg:w-app-sidebar lg:px-4">
        <Link href="/today" prefetch={null} aria-label={t("brand")} className="app-button flex min-h-control items-center justify-center rounded-control px-2 lg:justify-start">
          <BrandIcon className="lg:hidden" />
          <span className="hidden lg:inline-flex"><Logo /></span>
        </Link>
        <AppTabs sidebar links={links} inbox={<Suspense><InboxBadge live /></Suspense>} />
        <div className="mt-auto flex flex-col gap-4">
          <div className="hidden lg:block"><DonateCard sidebar /></div>
          <Suspense fallback={<span className="size-control skeleton-block rounded-full bg-surface-soft" />}><OwnerMenu sidebar /></Suspense>
        </div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="mx-auto flex w-full max-w-app shrink-0 items-center justify-between px-5 pt-3 md:hidden">
          <Link href="/today" prefetch={null} aria-label={t("brand")} className="app-button inline-flex min-h-control items-center md:hidden">
            <Logo className="text-xl" />
          </Link>
          <Suspense fallback={<span className="size-control skeleton-block rounded-full bg-surface-soft" />}><OwnerMenu /></Suspense>
        </header>
        <AppViewport>{children}</AppViewport>
        <div className="app-mobile-tabs shrink-0 bg-bg md:hidden">
          <AppTabs links={links} inbox={<Suspense><InboxBadge /></Suspense>} />
        </div>
      </div>
    </div>
  );
}
