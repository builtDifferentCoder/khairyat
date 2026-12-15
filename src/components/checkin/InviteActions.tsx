"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { respondToClub } from "@/app/actions/club";
import type { ClubResult } from "@/lib/club/model";
import { SITE_URL } from "@/lib/site";

export function RoomActions({ id }: { id: string }) {
  const t = useTranslations();
  const [result, action, pending] = useActionState<ClubResult, FormData>(respondToClub, { status: "idle" });
  return <form action={action} className="flex flex-wrap gap-2">
    <input type="hidden" name="member" value={id} />
    <Button type="submit" data-primary-action name="operation" value="accept" variant="brand" pending={pending} className="flex-1 px-3 text-sm active:brightness-90">{t("checkin.lookingOut.accept")}</Button>
    <Button type="submit" name="operation" value="decline" variant="secondary" disabled={pending} className="flex-1 px-3 text-sm">{t("checkin.lookingOut.decline")}</Button>
    {!["idle", "ready", "declined", "saved"].includes(result.status) && <p role="alert" className="w-full">{t("app.error")}</p>}
  </form>;
}

export function ShareInvite({ token }: { token: string }) {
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
    <h2 className="font-sans font-bold">{t("link")}</h2>
    <p className="mt-1 text-sm text-on-plum-muted">{t("hint")}</p>
    <div className="mt-3 flex gap-2">
      <input aria-label={t("link")} readOnly value={url} onFocus={e => e.currentTarget.select()}
        className="min-w-0 flex-1 rounded-control bg-plum-raised px-3 font-mono text-xs text-on-plum" />
      <button data-primary-action onClick={share} className="min-h-control rounded-control bg-sun px-4 font-bold text-on-bright">{t("share")}</button>
    </div>
    <p role="status" className="text-sm">{status !== "share" && t(status)}</p>
  </section>;
}
