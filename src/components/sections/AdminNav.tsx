"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

const paths = { overview: "/admin", today: "/admin/today", accounts: "/admin/accounts", waitlist: "/admin/waitlist" } as const;

export function AdminNav({ label, labels }: { label: string; labels: Record<keyof typeof paths, string> }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="order-last flex w-full flex-wrap gap-x-5 md:order-none md:w-auto">
      {(Object.keys(paths) as Array<keyof typeof paths>).map((id) => {
        const path = paths[id];
        const active = pathname === path || (id !== "overview" && pathname.startsWith(`${path}/`));
        return (
          <Link key={id} href={path} aria-current={active ? "page" : undefined} className={cn("flex min-h-control items-center text-sm font-semibold underline-offset-4", active ? "text-action-text underline" : "text-text-muted no-underline hover:underline")}>
            {labels[id]}
          </Link>
        );
      })}
    </nav>
  );
}
