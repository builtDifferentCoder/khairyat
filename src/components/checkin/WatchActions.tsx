"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { addBack, answerWatchRequest, resolveWatchAlert, type WatchActionResult } from "@/app/actions/looking-out";
import { Button, ButtonLink } from "@/components/ui/Button";

export function AddBack({ id, name, reciprocal }: { id: string; name: string; reciprocal?: "added" | "sent" | null }) {
  const t = useTranslations("checkin.lookingOut");
  const [state, action, pending] = useActionState<string, FormData>(addBack.bind(null, id), "");
  const status = reciprocal || state;
  if (status === "added" || status === "sent") return <p role="status" className="mt-auto text-sm font-bold text-text-muted">{t(status)}</p>;
  return <form className="mt-auto grid gap-2" action={action}>
    <Button type="submit" variant="secondary" aria-label={t("addLabel", { name })} pending={pending}
      className="px-3 text-sm">{t("addBack")}</Button>
    {status && <p role="alert" className="text-sm text-alert-text">{t(status === "full" ? "full" : "addError")}</p>}
  </form>;
}

export function WatchRequestActions({ id }: { id: string }) {
  const t = useTranslations("checkin.lookingOut");
  const [state, action, pending] = useActionState<WatchActionResult, FormData>(answerWatchRequest.bind(null, id), { status: "idle" });
  return (
    <form action={action} className="flex min-w-0 flex-wrap gap-2">
      <Button data-primary-action type="submit" name="answer" value="accepted" variant="primary" pending={pending} className="px-3 text-sm active:brightness-90">
        {t("accept")}
      </Button>
      <Button type="submit" name="answer" value="declined" variant="secondary" disabled={pending} className="size-control px-0!" aria-label={t("decline")}><X aria-hidden className="size-5 shrink-0" />
      </Button>
      {state.status === "unavailable" && <p role="alert" className="w-full text-sm text-alert-text">{t("requestError")}</p>}
    </form>
  );
}

export function WatchAlertActions({ id, checkin, phone, name }: { id: string; checkin: string; phone: string | null; name: string }) {
  const t = useTranslations("checkin.lookingOut");
  const [state, action, pending] = useActionState<WatchActionResult, FormData>(resolveWatchAlert.bind(null, id), { status: "idle" });
  return (
    <form action={action} className="flex min-w-0 flex-wrap gap-2">
      <input type="hidden" name="checkin" value={checkin} />
      {phone && <ButtonLink href={`tel:${phone}`} variant="brand" className="max-w-full wrap-anywhere px-3 text-center text-sm active:brightness-90">{t("call", { name })}</ButtonLink>}
      <Button data-primary-action type="submit" variant="secondary" disabled={pending} className="flex-1 px-3 text-sm">{t("reach")}</Button>
      {state.status === "unavailable" && <p role="alert" className="w-full text-sm text-alert-text">{t("reachError")}</p>}
    </form>
  );
}
