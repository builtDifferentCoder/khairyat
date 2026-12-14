"use client";

import { Eye, Settings, Sun, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { navigateAppTab } from "@/components/checkin/AppViewport";

const tabs = [
  { id: "today", icon: Sun },
  { id: "people", icon: UsersRound },
  { id: "lookingOut", icon: Eye },
  { id: "settings", icon: Settings },
] as const;

export type AppTab = (typeof tabs)[number]["id"];

export function TabAttention({ id, count, description }: { id: string; count: number; description: string }) {
  const badge = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const link = badge.current?.closest("a");
    if (!link) return;
    link.setAttribute("aria-describedby", id);
    return () => link.removeAttribute("aria-describedby");
  }, [id]);
  return <>
    <span ref={badge} aria-hidden="true" className="absolute end-1 top-0 rounded-full bg-alert-soft px-2 text-xs text-alert-text lg:static lg:ms-auto">{count}</span>
    <span id={id} hidden>{description}</span>
  </>;
}

type TabsProps = {
  active?: AppTab; links: Record<AppTab, string>; sidebar?: boolean; attention?: ReactNode;
};

function TabLinks({ active, links, sidebar = false, attention, pathname = "" }: TabsProps & { pathname?: string }) {
  const t = useTranslations("tabs");
  return (
    <nav aria-label={t("label")} className={sidebar ? "flex flex-col gap-1" : "grid grid-cols-4 border-t border-border bg-bg px-2 py-2"}>
      {tabs.map(({ id, icon: Icon }) => {
        const badge = id === "lookingOut" && attention;
        const href = links[id];
        const current = active ? id === active : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={id} href={href} prefetch={null} onNavigate={() => { if (!current) navigateAppTab(href); }}
            aria-current={current ? "page" : undefined}
            data-app-tab={id}
            className={`app-button relative flex min-h-control min-w-0 items-center justify-center gap-1 rounded-control font-bold hover:bg-surface-soft ${sidebar
              ? "px-2 py-3 text-sm lg:justify-start lg:gap-3 lg:px-4"
              : "flex-col px-1 py-2 text-center text-xs leading-tight"} ${current ? "bg-bg-warm text-active-tab" : "text-text-muted"}`}>
            <Icon aria-hidden="true" className="size-6 shrink-0" />
            <span className={sidebar ? "sr-only lg:not-sr-only" : "text-balance"}>{t(id)}</span>
            {badge}
          </Link>
        );
      })}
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
