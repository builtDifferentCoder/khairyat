"use client";

import { Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { actInGhostRoom } from "@/app/actions/ghost";
import { Button } from "@/components/ui/Button";
import { useRouter } from "@/i18n/navigation";
import { clubReportReason } from "@/lib/club/ghost-model";
import type { GhostLine } from "./useGhostRoom";

const control = "ghost-control rounded-control";
const primary = "ghost-primary rounded-control";

export function GhostSafety({ peer, transcript, source, preview = false }: {
  peer: string; transcript: GhostLine[]; source: "ghost_room" | "buddy_chat"; preview?: boolean;
}) {
  const t = useTranslations("club.ghost");
  const club = useTranslations("club");
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [pending, setPending] = useState<"block" | "report" | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => { if (preview && !dialog.current?.open) dialog.current?.showModal(); }, [preview]);

  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = clubReportReason.safeParse(new FormData(event.currentTarget).get("reason"));
    if (pending || !reason.success) return;
    setPending("report");
    try {
      const result = await actInGhostRoom(peer, { type: "report", source, reason: reason.data,
        transcript: transcript.slice(-200).map(({ text, own }) => ({ text, own })) });
      if (result.status === "reported") dialog.current?.close();
      setNotice(result.status === "reported" ? club("status.reported") : t("retry"));
    } catch { setNotice(t("retry")); } finally { setPending(null); }
  }

  async function block() {
    if (pending) return;
    setPending("block");
    try {
      const result = await actInGhostRoom(peer, { type: "block" });
      if (result.status === "blocked") {
        dialog.current?.close();
        router.replace("/club");
        router.refresh();
      } else setNotice(t("retry"));
    } catch { setNotice(t("retry")); } finally { setPending(null); }
  }

  return (
    <div className="shrink-0">
      <Button variant="surface" aria-haspopup="dialog" aria-label={t("safety")} onClick={() => { setNotice(""); dialog.current?.showModal(); }}
        className={`${control} club-icon-button ghost-safety-button size-touch lg:h-auto lg:w-auto`}>
        <Flag aria-hidden="true" className="size-5 shrink-0 lg:hidden" /><span className="hidden lg:inline">{t("safety")}</span>
      </Button>
      <dialog ref={dialog} aria-labelledby={title}
        className="fixed inset-0 m-auto max-h-11/12 w-11/12 max-w-app rounded-card border border-ghost-closed bg-ghost-surface p-5 text-ghost-ink backdrop:bg-ghost-black/75">
        <h2 id={title} className="club-display text-xl">{t("safety")}</h2>
        <form onSubmit={report} className="mt-3 grid min-w-0 gap-3">
          <label className="grid gap-1">
            <span>{club("reason")}</span>
            <select name="reason" className="min-h-control w-full rounded-control border border-ghost-closed bg-ghost-bg px-2">
              {clubReportReason.options.map((reason) => <option value={reason} key={reason}>{club(`reasons.${reason}`)}</option>)}
            </select>
          </label>
          {transcript.length > 0 && <p className="text-sm text-ghost-muted">{t("reportTranscript")}</p>}
          <Button type="submit" variant="surface" className={primary} pending={pending === "report"} disabled={pending !== null}>{club("report")}</Button>
          <Button variant="surface" className={control} onClick={block} pending={pending === "block"} disabled={pending !== null}>{club("block")}</Button>
          <Button variant="surface" className={control} onClick={() => dialog.current?.close()}>{club("decline")}</Button>
        </form>
        {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
      </dialog>
      {notice === club("status.reported") && <p role="status" className="sr-only">{notice}</p>}
    </div>
  );
}
