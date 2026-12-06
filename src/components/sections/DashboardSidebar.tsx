"use client";

import { Menu, X } from "lucide-react";
import { useSelectedLayoutSegment } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

const LINKS = [
  { key: "dashboard", href: "/dashboard" },
  { key: "settings", href: "/dashboard/settings" },
  { key: "pricing", href: "/dashboard/pricing" },
] as const;

export function DashboardSidebar({ preferences, profile }: { preferences: ReactNode; profile: ReactNode }) {
  const t = useTranslations("app");
  const active = useSelectedLayoutSegment() ?? "dashboard";
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <header className="rounded-b-band bg-bg-warm text-text">
      <Container className="flex min-h-header flex-wrap items-center gap-x-6 py-2">
        <Link href="/dashboard" className="me-auto md:me-0"><Logo /></Link>
        <button
          type="button"
          aria-label={t("nav")}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="grid size-control place-items-center md:hidden"
        >
          {open ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
        </button>
        <nav
          id={id}
          aria-label={t("nav")}
          className={cn("w-full flex-wrap items-center gap-x-5 md:flex md:w-auto md:flex-1", open ? "flex" : "hidden")}
        >
          {LINKS.map(({ key, href }) => (
            <Link
              key={key}
              href={href}
              aria-current={active === key ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={cn("inline-flex min-h-control items-center border-b-2 text-sm font-bold hover:underline", active === key ? "border-brand" : "border-transparent")}
            >
              {t(key)}
            </Link>
          ))}
          <div className="ms-auto flex items-center gap-1">{preferences}{profile}</div>
        </nav>
      </Container>
    </header>
  );
}
