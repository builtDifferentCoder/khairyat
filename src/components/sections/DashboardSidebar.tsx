"use client";

import { CreditCard, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Settings, X } from "lucide-react";
import { useSelectedLayoutSegment } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

const sections = {
  dashboard: { href: "/dashboard", Icon: LayoutDashboard },
  settings: { href: "/dashboard/settings", Icon: Settings },
  pricing: { href: "/dashboard/pricing", Icon: CreditCard },
} as const;

export function DashboardSidebar({ preferences, profile }: { preferences: ReactNode; profile: ReactNode }) {
  const t = useTranslations("app");
  const activeSection = useSelectedLayoutSegment() ?? "dashboard";
  const navId = useId();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  function sectionLink(section: keyof typeof sections) {
    const { href, Icon } = sections[section];
    const active = activeSection === section;
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        onClick={() => setOpen(false)}
        className={cn(
          "flex min-h-control items-center gap-3 rounded-sm px-3 py-2 text-sm font-semibold no-underline",
          collapsed && "md:size-control md:justify-center md:px-0",
          active ? "bg-primary text-on-primary" : "text-text-muted hover:bg-bg-subtle hover:text-text",
        )}
      >
        <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
        <span className={collapsed ? "md:sr-only" : undefined}>{t(section)}</span>
      </Link>
    );
  }

  return (
    <aside className={cn(
      "border-b border-border bg-surface md:sticky md:top-0 md:flex md:min-h-dvh md:shrink-0 md:flex-col md:self-start md:border-e md:border-b-0",
      collapsed ? "md:basis-16" : "md:basis-1/3 lg:basis-1/4",
    )}>
      <div className={cn("flex min-h-16 items-center justify-between gap-1 px-3", collapsed && "md:justify-center md:px-2")}>
        <Link href="/dashboard" onClick={() => setOpen(false)} className={cn("no-underline", collapsed && "md:hidden")}>
          <Logo className="text-xl" />
        </Link>
        <div className={cn("ms-auto flex items-center", collapsed && "md:hidden")}>{preferences}</div>
        <button
          type="button"
          aria-label={t("nav")}
          aria-expanded={open}
          aria-controls={navId}
          onClick={() => setOpen(!open)}
          className="grid size-control place-items-center rounded-sm text-text hover:bg-bg-subtle md:hidden"
        >
          {open ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
        </button>
        <button
          type="button"
          aria-label={t("sidebar")}
          aria-expanded={!collapsed}
          aria-controls={navId}
          onClick={() => setCollapsed(!collapsed)}
          className="hidden size-control shrink-0 place-items-center rounded-sm text-text hover:bg-bg-subtle md:grid"
        >
          {collapsed ? <PanelLeftOpen aria-hidden="true" className="size-5 rtl:-scale-x-100" /> : <PanelLeftClose aria-hidden="true" className="size-5 rtl:-scale-x-100" />}
        </button>
      </div>
      <nav
        id={navId}
        aria-label={t("nav")}
        className={cn("flex-1 flex-col gap-6 px-3 pb-4", open ? "flex" : "hidden md:flex", collapsed && "md:items-center md:px-2")}
      >
        {sectionLink("dashboard")}
        <div className="mt-auto flex flex-col gap-1 border-t border-border pt-3">
          {sectionLink("pricing")}
          <div className={cn("relative flex items-center justify-between gap-2", collapsed && "md:flex-col md:gap-1")}>
            {sectionLink("settings")}
            {profile}
          </div>
        </div>
      </nav>
    </aside>
  );
}
