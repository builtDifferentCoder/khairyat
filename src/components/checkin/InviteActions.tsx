"use client";

import { useActionState, useState } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonClasses } from "@/components/ui/Button";
import { respondToClub } from "@/app/actions/club";
import type { ClubResult } from "@/lib/club/model";
import { SITE_URL } from "@/lib/site";

export function RoomActions({ id }: { id: string }) {
  const t = useTranslations();
  const [result, action, pending] = useActionState<ClubResult, FormData>(respondToClub, { status: "idle" });
  return <form action={action} className="flex flex-wrap gap-2">
    <input type="hidden" name="member" value={id} />
    <Button type="submit" data-primary-action name="operation" value="accept" variant="brand" pending={pending} className="px-3 text-sm active:brightness-90">{t("checkin.lookingOut.accept")}</Button>
    <Button type="submit" name="operation" value="decline" variant="secondary" disabled={pending} className="size-control px-0!" aria-label={t("checkin.lookingOut.decline")}><X aria-hidden className="size-5 shrink-0" /></Button>
    {!["idle", "ready", "declined", "saved"].includes(result.status) && <p role="alert" className="w-full">{t("app.error")}</p>}
  </form>;
}

export function ShareInvite({ token, adding = false }: { token: string; adding?: boolean }) {
  const t = useTranslations("invites");
  const [status, set] = useState<"share" | "copied" | "copyError">("share");
  const url = SITE_URL + "/i/" + token;
  async function share() {
    if (navigator.share) {
      try { await navigator.share({ url }); return; }
      catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); set("copied"); }
    catch { set("copyError"); }
  }
  return <section className="min-w-0 rounded-card bg-plum p-4 text-on-plum">
    <h2 className="font-sans font-bold">{t(adding ? "shareTitle" : "link")}</h2>
    <p className="mt-1 text-sm text-on-plum-muted">{t("hint")}</p>
    <div className="mt-3 flex flex-col gap-3">
      <input aria-label={t("link")} readOnly value={url} onFocus={e => e.currentTarget.select()}
        className="min-h-control w-full min-w-0 rounded-control bg-plum-raised px-3 font-mono text-xs text-on-plum" />
      <div className="flex flex-wrap gap-2">
        <button type="button" data-primary-action onClick={share} className="app-button min-h-control flex-1 rounded-control bg-sun px-3 font-bold text-on-bright">{t(status === "copied" ? "copied" : "share")}</button>
        <a className={buttonClasses("surface", "flex-1 px-3 text-sm")} href={"https://wa.me/?text=" + encodeURIComponent(t("whatsappText", { link: url }))}
          target="_blank" rel="noopener noreferrer">{t("whatsapp")}</a>
      </div>
    </div>
    <p role="status" className="text-sm">{status === "copyError" && t(status)}</p>
  </section>;
}
