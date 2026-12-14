"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { changeBuddyChat, inviteBuddy } from "@/app/actions/ghost";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useRouter } from "@/i18n/navigation";
import { buddyMessages, buddyText, type BuddyMessage } from "@/lib/club/ghost-model";
import { GhostSafety } from "./GhostSafety";

export function BuddyChat({ name, peer, initial, preview }: { name: string; peer: string; initial: BuddyMessage[]; preview: boolean }) {
  const t = useTranslations("club.ghost");
  const club = useTranslations("club");
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [fault, setFault] = useState("");
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (preview || pending || closed) return;
    const controller = new AbortController();
    async function poll() {
      if (document.hidden) return;
      try {
        const response = await fetch(`/api/club/buddy/${peer}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 404) { setClosed(true); setMessages([]); }
        if (!response.ok) return;
        const parsed = buddyMessages.safeParse((await response.json()).messages);
        if (parsed.success && !controller.signal.aborted) setMessages(parsed.data);
      } catch { /* Keep the last loaded messages during a transient disconnect. */ }
    }
    const poller = window.setInterval(() => void poll(), 4_000);
    return () => { controller.abort(); window.clearInterval(poller); };
  }, [closed, peer, pending, preview]);

  async function mutate(input: { type: "send"; text: string } | { type: "delete"; message: string }) {
    if (pending || closed) return;
    setPending(input.type === "send" ? "send" : input.message);
    setFault("");
    try {
      const result = await changeBuddyChat(peer, input);
      if (!result) setFault(t("retry"));
      else {
        setMessages(result);
        if (input.type === "send") setText("");
      }
    } catch { setFault(t("retry")); } finally { setPending(null); }
  }

  async function add() {
    if (pending || closed) return;
    setPending("invite");
    try {
      const result = await inviteBuddy(peer);
      if (result === "saved") router.push("/people");
      else setFault(result === "limit" ? club("status.limit") : t("retry"));
    } catch { setFault(t("retry")); } finally { setPending(null); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = buddyText.safeParse(text);
    if (message.success) void mutate({ type: "send", text: message.data });
  }

  if (closed) return <><h1 className="text-app-heading">{t("roomClosed")}</h1><ButtonLink href="/club" variant="secondary">{t("back")}</ButtonLink></>;
  const transcript = messages.map(({ id, own, body }) => ({ id, own, text: body }));
  return (
    <section className="grid min-w-0 gap-4" data-clear-state={!messages.length || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="min-w-0 text-app-heading wrap-anywhere">{t("buddyTitle", { name })}</h1>
        <GhostSafety peer={peer} source="buddy_chat" transcript={transcript} />
      </div>
      <div role="log" aria-label={t("buddyTitle", { name })}>
        <ol className="flex min-w-0 flex-col gap-2 rounded-card bg-surface p-3">
        {messages.map(({ id, body, own }) => <li key={id} className={`flex max-w-11/12 items-center gap-1 rounded-control px-2 ${own ?
          "self-end bg-surface-soft" : "self-start bg-bg"}`}>
          <p className="min-w-0 px-2 py-2 wrap-anywhere">{body}</p>
          {own && <Button variant="surface" className="club-icon-button size-touch shrink-0" aria-label={t("deleteMessage")}
            disabled={pending !== null} pending={pending === id} onClick={() => mutate({ type: "delete", message: id })}>
            {pending !== id && <Trash2 aria-hidden="true" className="size-4 shrink-0" />}
          </Button>}
        </li>)}
        {!messages.length && <li className="p-2 text-text-muted">{t("buddyPlaceholder", { name })}</li>}
        </ol>
      </div>
      {fault && <p role="status" className="text-alert-text">{fault}</p>}
      <form onSubmit={submit} className="ghost-send grid min-w-0 gap-2">
        <input aria-label={t("message")} value={text} maxLength={1000} onChange={(event) => setText(event.target.value)}
          placeholder={t("buddyPlaceholder", { name })} className="min-h-control min-w-0 rounded-control border border-border bg-surface px-3" />
        <Button type="submit" disabled={!text.trim() || pending !== null} pending={pending === "send"}>{t("send")}</Button>
      </form>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" data-primary-action onClick={add} disabled={pending !== null} pending={pending === "invite"}>{t("addBuddy")}</Button>
        <ButtonLink href="/club?view=buddies" variant="secondary">{t("back")}</ButtonLink>
      </div>
    </section>
  );
}
