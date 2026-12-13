import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/cn";

export function PublicLinkFrame({ warm, children }: { warm?: boolean; children: ReactNode }) {
  return (
    <div className={cn("min-h-dvh", warm && "bg-bg-warm")}>
      <main className="mx-auto flex min-h-dvh max-w-app flex-col gap-4 px-6 py-8 md:py-12">
        <Logo className="self-start text-xl" />
        {children}
      </main>
    </div>
  );
}

export async function InactiveLink() {
  const t = await getTranslations();
  return (
    <PublicLinkFrame>
      <h1 className="mt-6 text-app-heading">{t("alerts.unavailable")}</h1>
      <ButtonLink data-primary-action href="/" variant="secondary">{t("notFound.cta")}</ButtonLink>
    </PublicLinkFrame>
  );
}
