"use client";

import { Inbox, Ghost, Sun, UsersRound, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { navigateAppTab } from "@/components/checkin/AppViewport";

const tabs = [
  { id: "today", icon: Sun },
  { id: "people", icon: UsersRound },
  { id: "inbox", icon: Inbox },
  { id: "club", icon: Ghost },
] as const;

export type AppTab = (typeof tabs)[number]["id"];

export function TabAttention({ id, count, description, invite }: { id: string; count: number; description: string; invite?: boolean }) {
  const badge = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const link = badge.current?.closest("a");
    if (!link) return;
    link.setAttribute("aria-describedby", id);
    return () => link.removeAttribute("aria-describedby");
  }, [id]);
  return <>
    <span ref={badge} aria-hidden="true" className={`absolute end-0 top-0 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-heavy lg:static lg:ms-auto ${invite ? "bg-invite-count text-ghost-black" : "bg-alert-soft text-alert-text"}`}>{invite && count > 9 ? "9+" : count}</span>
    <span id={id} hidden>{description}</span>
  </>;
}

type TabsProps = {
  active?: AppTab; links: Record<AppTab, string>; sidebar?: boolean; inbox?: ReactNode;
};

function TabLink({ id, icon: Icon, href, current, sidebar, children }: {
  id: AppTab; icon: LucideIcon; href: string; current: boolean; sidebar: boolean; children?: ReactNode;
}) {
  const t = useTranslations("tabs");
  return (
    <Link href={href} prefetch={null} onNavigate={() => { if (!current) navigateAppTab(href); }}
      aria-current={current ? "page" : undefined} data-app-tab={id}
      className={`app-button relative flex min-h-control min-w-0 items-center justify-center gap-1 rounded-control font-bold hover:bg-surface-soft ${sidebar
        ? "px-2 py-3 text-sm lg:justify-start lg:gap-3 lg:px-4"
        : "flex-col px-1 py-2 text-center text-xs leading-tight"} ${current ? "bg-bg-warm text-active-tab" : "text-text-muted"}`}>
      <Icon aria-hidden="true" className="size-6 shrink-0" />
      <span className={sidebar ? "sr-only lg:not-sr-only" : "text-balance"}>{t(id === "people" ? "peopleMobile" : id === "club" ? "clubMobile" : id)}</span>
      {children}
    </Link>
  );
}

function TabLinks({ active, links, sidebar = false, inbox, pathname = "" }: TabsProps & { pathname?: string }) {
  const t = useTranslations("tabs");
  const entries = tabs.map(({ id, icon }) => {
    const href = links[id];
    const current = active ? id === active : (id === "people" && pathname === "/looking-out-for") || pathname === href || pathname.startsWith(`${href}/`);
    return <TabLink key={id} id={id} icon={icon} href={href} current={current} sidebar={sidebar}>
      {id === "inbox" && inbox}
    </TabLink>;
  });
  return (
    <nav aria-label={t("label")} className={sidebar ? "flex flex-col gap-1" : "app-tab-grid grid grid-cols-4 border-t border-border bg-bg px-2 py-2"}>
      {entries}
    </nav>
  );
}

function CurrentTab(props: TabsProps) {
  return <TabLinks {...props} pathname={usePathname()} />;
}

export function AppTabs(props: TabsProps) {
  if (props.active) return <TabLinks {...props} />;
  return <Suspense fallback={<TabLinks {...props} />}><CurrentTab {...props} /></Suspense>;
}
