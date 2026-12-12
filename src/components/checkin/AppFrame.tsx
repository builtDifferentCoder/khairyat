import type { ReactNode } from "react";
import { AppTabs } from "@/components/ui/AppTabs";
import { cn } from "@/lib/cn";

const links = { today: "/today", people: "/people", settings: "/settings" } as const;

export function AppFrame({ active, warm, children }: {
  active: keyof typeof links;
  warm?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-h-dvh flex-col", warm && "bg-bg-warm")}>
      <main id="main" className="mx-auto flex w-full max-w-app flex-1 flex-col gap-5 px-5 py-6 md:px-6 md:py-10">
        {children}
      </main>
      <div className="md:order-first"><AppTabs active={active} links={links} /></div>
    </div>
  );
}
