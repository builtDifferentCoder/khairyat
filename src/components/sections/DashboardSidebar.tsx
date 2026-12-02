"use client";

import { CreditCard, LayoutDashboard, Menu, Settings, X } from "lucide-react";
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
          active ? "bg-primary text-on-primary" : "text-text-muted hover:bg-bg-subtle hover:text-text",
        )}
      >
        <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
        {t(section)}
      </Link>
    );
  }

  return (
    <aside className="border-b border-border bg-surface md:sticky md:top-0 md:flex md:h-dvh md:basis-1/4 md:shrink-0 md:flex-col md:self-start md:overflow-y-auto md:border-e md:border-b-0 lg:basis-1/5">
      <div className="flex min-h-16 items-center justify-between px-4 lg:px-6">
        <Link href="/dashboard" onClick={() => setOpen(false)} className="no-underline">
          <Logo className="text-xl lg:text-2xl" />
        </Link>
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
      </div>
      <nav
        id={navId}
        aria-label={t("nav")}
        className={cn("flex-1 flex-col gap-6 px-4 pb-4 lg:px-6", open ? "flex" : "hidden md:flex")}
      >
        {sectionLink("dashboard")}
        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-3">
          <div className="flex flex-col gap-1">
            {sectionLink("settings")}
            {sectionLink("pricing")}
          </div>
          <div className="flex items-center gap-1">{preferences}</div>
          <div className="border-t border-border pt-3">{profile}</div>
        </div>
      </nav>
    </aside>
  );
}
