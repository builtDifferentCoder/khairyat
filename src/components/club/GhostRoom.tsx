"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { actInGhostRoom } from "@/app/actions/ghost";
import { Button, ButtonLink } from "@/components/ui/Button";
import { filterGhostMessage, ghostMessage } from "@/lib/club/ghost-message";
import { ghostChatTime, type GhostRoomState } from "@/lib/club/ghost-model";
import { GhostAvatar, GhostPattern } from "./GhostAvatar";
import { GhostSafety } from "./GhostSafety";
import { useGhostRoom, type GhostLine } from "./useGhostRoom";

const control = "ghost-control rounded-control";
const primary = "ghost-primary rounded-control";

function GhostTimer({ remaining, decision = false }: { remaining: number; decision?: boolean }) {
  const t = useTranslations("club.ghost");
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const label = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const urgent = decision || seconds <= 30;
  return (
    <div role="timer" aria-label={t("timeLeft", { time: label })}
      className={`ghost-timer relative mx-auto grid shrink-0 place-items-center ${urgent ? "text-ghost-timer" : "text-ghost-mint"}`}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full" aria-hidden="true">
        <circle cx="100" cy="100" r="88" className="stroke-ghost-surface" strokeWidth="10" fill="none" />
        <circle cx="100" cy="100" r="88" stroke="currentColor" strokeWidth="10" fill="none" pathLength="100"
          strokeDasharray="100" strokeDashoffset={100 - Math.min(100, Math.max(0, remaining * 100 / ghostChatTime))}
          transform="rotate(-90 100 100)" strokeLinecap="round" className={urgent && !decision ? "ghost-timer-pulse" : undefined} />
      </svg>
      <span aria-hidden="true" className="relative grid text-center">
        <span className={`ghost-time club-display tabular-nums ${urgent ? "text-ghost-timer" : "text-ghost-ink"}`}>{label}</span>
        <span className="text-sm text-ghost-muted">{t("left")}</span>
      </span>
    </div>
  );
}

function GhostChat({ messages, terms, enabled, send }: {
  messages: GhostLine[]; terms: string[]; enabled: boolean; send: (text: string) => Promise<string>;
}) {
  const t = useTranslations("club.ghost");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const warning = filterGhostMessage(draft, terms).warnings;
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages.length]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = ghostMessage.safeParse(draft);
    if (pending || !enabled || !message.success) return;
    setPending(true);
    setNotice("");
    try {
      const result = await send(message.data);
      if (result === "sent") setDraft("");
      else setNotice(result === "limit" ? t("messageLimit") : t("retry"));
    } finally { setPending(false); }
  }

  return (
    <section aria-label={t("chat")} className="ghost-chat grid min-h-0 min-w-0 gap-2 lg:rounded-block lg:border lg:border-ghost-room-closed lg:bg-ghost-surface/75 lg:p-5">
      <div ref={log} role="log" aria-label={t("chat")} className="min-h-24 min-w-0 overflow-y-auto overscroll-contain">
        <ol className="flex min-w-0 flex-col gap-2 py-2">
        {messages.map(({ id, text, own }) => {
          const filtered = filterGhostMessage(text, terms);
          return <li key={id} className={`ghost-bubble max-w-11/12 rounded-control px-3 py-2 wrap-anywhere ${own ?
            "ghost-own self-end bg-ghost-mint text-ghost-bg" : "self-start bg-ghost-surface"}`}>
            {filtered.display}
            {filtered.warnings && <p className={`mt-1 text-sm ${own ? "text-ghost-bg" : "text-ghost-mint"}`}>{t("hidden")}</p>}
          </li>;
        })}
        {!messages.length && <li className="text-sm text-ghost-muted">{enabled ? t("emptyChat") : t("connecting")}</li>}
        </ol>
      </div>
      <div className="min-w-0">
        {warning && <p className="mb-2 text-sm text-ghost-mint">{t("hidden")}</p>}
        {notice && <p className="mb-2 text-sm text-ghost-timer" role="status">{notice}</p>}
        <form onSubmit={submit} className="ghost-send grid min-w-0 gap-2">
          <input aria-label={t("message")} data-primary-action className="min-h-control min-w-0 rounded-control bg-ghost-surface px-3 text-ghost-ink placeholder:text-ghost-muted"
            placeholder={t("placeholder")} value={draft} maxLength={500} onChange={(event) => setDraft(event.target.value)} />
          <Button type="submit" variant="surface" aria-label={t("send")} data-primary-action disabled={!enabled || !draft.trim()}
            pending={pending} className={`${primary} min-w-touch px-3 lg:px-5`}>
            {!pending && <ArrowRight aria-hidden="true" className="size-5 lg:hidden" />}
            <span className="hidden lg:inline">{t("send")}</span>
          </Button>
        </form>
      </div>
    </section>
  );
}

function GhostStage({ children, safety, black = false }: { children: ReactNode; safety?: ReactNode; black?: boolean }) {
  return <main className={`relative isolate grid min-h-dvh overflow-hidden px-6 pt-6 pb-8 text-ghost-ink ${black ? "bg-ghost-black" : "bg-ghost-bg"}`}>
    <GhostPattern />
    <div className="relative mx-auto flex w-full max-w-app flex-col">
      {safety && <div className="absolute end-0 top-0">{safety}</div>}
      {children}
    </div>
  </main>;
}

export function GhostRoom({ initial, now, test, terms, preview, initialLines }: {
  initial: GhostRoomState; now: number; test: boolean; terms: string[]; preview?: string; initialLines: GhostLine[];
}) {
  const t = useTranslations("club.ghost");
  const live = useGhostRoom(initial, now, test, Boolean(preview), initialLines, terms);
  const [action, setAction] = useState<"enter" | "keep" | "ghost" | null>(null);
  const [notice, setNotice] = useState("");
  const state = live.state;
  const peer = state?.peer ?? initial.peer;
  const left = state?.endsAt ? Date.parse(state.endsAt) - live.now : 0;
  const phase = state?.phase === "live" && left <= 0 ? "decide" : state?.phase;
  const safety = <GhostSafety peer={peer.publicId} source="ghost_room" transcript={live.reportable ? live.messages : []} preview={preview === "report"} />;
  const back = <ButtonLink href="/club" variant="surface" className={control} data-primary-action>{t("back")}</ButtonLink>;

  async function act(option: "enter" | "keep" | "ghost") {
    if (action) return;
    setAction(option);
    setNotice("");
    try {
      const result = await actInGhostRoom(peer.publicId, option === "enter" ? { type: option } : { type: "choose", option });
      if (result.status === "saved" && result.state) live.setState(result.state);
      else setNotice(result.status === "limit" ? t("roomLimit") : t("retry"));
    } catch { setNotice(t("retry")); } finally { setAction(null); }
  }

  if (phase === "live") return (
    <main className="ghost-live relative isolate flex h-dvh min-h-0 flex-col overflow-hidden bg-ghost-bg text-ghost-ink">
      <GhostPattern />
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-ghost-closed px-4 py-3 lg:border-b lg:px-8 lg:py-4">
        <GhostAvatar letter={peer.letter} className="ghost-visitor text-lg lg:hidden" />
        <h1 className="club-display text-sm font-bold uppercase tracking-wide text-ghost-mint">{t("live")}</h1>
        <p className="hidden text-ghost-muted lg:block">{t("vanish")}</p>
        {safety}
      </header>
      <div className="ghost-live-layout mx-auto grid min-h-0 w-full flex-1 gap-3 px-4 pb-4 lg:gap-8 lg:px-8 lg:py-6">
        <div className="flex flex-col justify-center gap-5">
          <GhostTimer remaining={left} />
          <div className="hidden items-center justify-center gap-4 lg:flex">
            <GhostAvatar letter={initial.self.letter} /><span className="font-bold text-ghost-muted">{t("and")}</span><GhostAvatar letter={peer.letter} />
          </div>
          <p className="hidden text-center text-ghost-muted lg:block">{t("choiceHint")}</p>
        </div>
        <GhostChat messages={live.messages} terms={terms} enabled={live.connected} send={live.send} />
      </div>
      {live.networkError && <div className="flex items-center justify-between gap-2 px-4 pb-2 text-sm">
        <p role="status">{t("retry")}</p><Button variant="surface" className={control} onClick={live.retry}>{t("tryAgain")}</Button>
      </div>}
    </main>
  );

  if (phase === "decide") return (
    <GhostStage safety={safety}>
      <p className="club-display text-center font-bold uppercase tracking-wide text-ghost-timer">{t("timesUp")}</p>
      <div className="mt-4"><GhostTimer remaining={0} decision /></div>
      <h1 className="club-display mt-4 text-center text-app-heading">{t("decide", { letter: peer.letter })}</h1>
      <p className="mt-3 text-center text-ghost-muted">{t("decideBody")}</p>
      {notice && <p role="status" className="mt-3 text-center text-ghost-timer">{notice}</p>}
      <div className="mt-auto grid grid-cols-2 gap-3 pt-8">
        <Button variant="surface" className={`${control} py-4`} onClick={() => act("ghost")}
          disabled={Boolean(action || state?.chosen)} pending={action === "ghost"}>{t("ghost")}</Button>
        <Button variant="surface" className={`${primary} shadow-ghost-primary py-4`} data-primary-action onClick={() => act("keep")}
          disabled={Boolean(action || state?.chosen)} pending={action === "keep"}>{t("keep")}</Button>
      </div>
      <p className="mt-3 text-center text-sm text-ghost-muted" role="status">{state?.chosen ? t("choiceSaved") : t("decisionWindow")}</p>
    </GhostStage>
  );

  if (phase === "kept" || phase === "ghosted") {
    const kept = phase === "kept";
    return (
      <GhostStage safety={safety} black={!kept}>
        {kept && <p className="club-display text-center font-bold uppercase tracking-wide text-ghost-mint">{t("bothKeep")}</p>}
        <div className={`flex flex-col items-center gap-4 py-6 text-center ${kept ? "mt-8 mb-auto" : "my-auto"}`}>
          <div className="flex items-center gap-5">
            {kept && <><GhostAvatar letter={initial.self.letter} variant="buddy" className="ghost-kept-avatar size-24 text-3xl" /><span aria-hidden="true" className="text-3xl text-ghost-mint">+</span></>}
            <GhostAvatar letter={peer.letter} variant={kept ? "buddy" : "ghosted"} className={kept ? "ghost-kept-avatar size-24 text-3xl" : "size-28 text-3xl"} />
          </div>
          <h1 className={`club-display ${kept ? "text-app-heading" : "text-page-mobile"}`}>{kept ? t("meet", { name: state?.firstName ?? peer.letter }) : t("ghosted")}</h1>
          <p className="text-ghost-muted">{kept ? t("keptBody") : t("ghostedBody", { letter: peer.letter })}</p>
        </div>
        <div className="grid gap-2">
          {kept && <ButtonLink href={`/club/buddy?peer=${peer.publicId}`} variant="surface" className={primary} data-primary-action>{t("chatMore")}</ButtonLink>}
          {back}
        </div>
      </GhostStage>
    );
  }

  return (
    <GhostStage safety={safety}>
      <section className="my-auto grid justify-items-center gap-4 py-8 text-center" data-clear-state={phase !== "ready" || undefined}>
        <GhostAvatar letter={peer.letter} className="size-24 text-3xl" />
        <h1 className="club-display text-app-heading">{phase === "ready" ? t("title") : phase === "paused" ? t("paused") : t("roomClosed")}</h1>
        {phase === "ready" && <>
          <p className="text-ghost-muted">{state?.entered ? t("waiting", { letter: peer.letter }) : t("entry")}</p>
          {!state?.entered && <Button variant="surface" className={primary} data-primary-action onClick={() => act("enter")} pending={action === "enter"}>{t("enter")}</Button>}
        </>}
        {notice && <p role="status" className="text-ghost-timer">{notice}</p>}
      </section>
      {back}
    </GhostStage>
  );
}
