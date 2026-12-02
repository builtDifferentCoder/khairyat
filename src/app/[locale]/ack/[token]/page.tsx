import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { Logo } from "@/components/ui/Logo";
import { engineContext } from "@/lib/whatsapp/runtime";
import { verifyAck } from "@/lib/whatsapp/security";
import { AckForm } from "./AckForm";

export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false, follow: false }, title: "Khairyat check-in" };
export const instant = false;

async function AckContent({ params }: Pick<PageProps<"/[locale]/ack/[token]">, "params">) {
  await connection();
  const { locale, token } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("ack");
  const context = await engineContext();
  const valid = context && verifyAck(token, context.now, context.engine.ackSecret);
  if (valid && await context.engine.store.canAck(valid)) return <AckForm token={token} />;
  return <><h1 className="text-3xl">{t("unavailableTitle")}</h1><p className="text-text-muted">{t("unavailableBody")}</p></>;
}

export default function AckPage({ params }: PageProps<"/[locale]/ack/[token]">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-text flex-col items-start justify-center gap-4 px-4 py-12">
      <Logo className="mb-3 text-xl" />
      <Suspense fallback={null}><AckContent params={params} /></Suspense>
    </main>
  );
}
