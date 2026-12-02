"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { confirmAck } from "./actions";

export function AckForm({ token }: { token: string }) {
  const t = useTranslations("ack");
  const [state, submit, pending] = useActionState(async () => confirmAck(token), null);
  return (
    <>
      <h1 className="text-3xl">{t(state ? `${state}Title` : "title")}</h1>
      <p className="text-text-muted" role="status">{t(state ? `${state}Body` : "body")}</p>
      {!state && <form action={submit}><Button type="submit" disabled={pending}>{t("confirm")}</Button></form>}
    </>
  );
}
