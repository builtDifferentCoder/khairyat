"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Bell, Check, Flame, Ghost, UsersRound } from "lucide-react";
import { olderNotifications, readNotifications } from "@/app/actions/inbox";
import { checkIn, type Result } from "@/app/actions/checkin";
import { groupDay, type FeedRow } from "@/lib/checkin/feed-model";
import { displayTime } from "@/lib/checkin/schedule";
import { Button } from "@/components/ui/Button";

export function Yep({ id }: { id: string }) {
  const t = useTranslations();
  const [state, action, pending] = useActionState<Result, FormData>(checkIn, {status:"idle"});
  return <form action={action}>
    <input type="hidden" name="id" value={id} />
    <Button type="submit" data-primary-action pending={pending}>{t("invites.yep")}</Button>
    {["invalid","unavailable"].includes(state.status) && <p role="alert">{t("app.error")}</p>}
  </form>;
}

function Icon({kind}: {kind:string}) {
  const [Symbol, tone] = kind === "checked_in" ? [Check, "bg-ok-soft text-ok-text"] :
    kind === "streak_tier" ? [Flame, "bg-sun text-on-bright"] :
    kind.includes("invite") ? [UsersRound, "bg-surface-soft text-text"] :
    kind === "club" || kind === "ghost_room_request" ? [Ghost, "bg-ghost-bg text-ghost-ink"] :
    [Bell, "bg-sun text-on-bright"];
  return <span aria-hidden className={"grid size-10 shrink-0 place-items-center rounded-tile " + tone}><Symbol className="size-5" /></span>;
}

type Page = { rows: FeedRow[]; more: boolean };
export function InboxFeed({initial, now, zone, unread}: {initial:Page; now:Date; zone:string; unread:number}) {
  const t = useTranslations("invites");
  const router = useRouter();
  const [extra, setExtra] = useState<Page>({rows:[], more:initial.more});
  const [busy, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  const rows = [...initial.rows, ...extra.rows];
  useEffect(() => {
    const button = next.current;
    if (!button || busy || failed || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) { observer.disconnect(); button.click(); }
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [busy, failed, extra]);
  function mark(row?: FeedRow) {
    start(async () => {
      setFailed(false);
      try {
        if (!row?.read_at && !await readNotifications(row?.id ?? null)) throw new Error();
        if (row) router.push(row.url);
      } catch { setFailed(true); }
    });
  }
  function load() {
    start(async () => {
      setFailed(false);
      try {
        const {id, created_at} = rows[rows.length-1];
        const page = await olderNotifications({id, created_at});
        setExtra({rows:[...extra.rows, ...page.rows], more:page.more});
      } catch { setFailed(true); }
    });
  }
  const groups = Object.groupBy(rows, row => groupDay(row.created_at, now, zone));
  return <div className="grid min-w-0 gap-2">
    {failed && <p role="alert" className="text-alert-text">{t("error")}</p>}
    {Object.entries(groups).map(([day, items], index) => <section key={day}>
      <div className="flex min-h-control flex-wrap items-center justify-between gap-1">
        <h2 className="font-sans text-xs font-heavy tracking-wide text-text-muted uppercase">{t(day as keyof typeof groups)}</h2>
        {!index && unread > 0 && <button className="min-h-control rounded-control text-sm font-bold text-active-tab hover:bg-surface-soft active:brightness-90" disabled={busy} onClick={() => mark()}>{t("read")}</button>}
      </div>
      <ul className="grid gap-1">{items.map(row => <li key={row.id}>
        <button data-primary-action className="flex w-full min-w-0 items-center gap-3 rounded-tile px-1 py-2 text-start hover:bg-surface-soft active:brightness-90"
          onClick={() => mark(row)} disabled={busy}>
          <Icon kind={row.kind} />
          <span className="min-w-0 flex-1 text-sm wrap-anywhere">
            <span className={row.read_at ? "" : "font-heavy"}>{row.body}</span>
            <time dateTime={row.created_at} className="block text-xs text-text-muted">{displayTime(row.created_at, zone)}</time>
          </span>
          {!row.read_at && <span className="size-2 shrink-0 rounded-full bg-coral"><span className="sr-only">{t("unread")}</span></span>}
        </button>
      </li>)}</ul>
    </section>)}
    {extra.more && <button ref={next} className="min-h-control rounded-control font-bold hover:bg-surface-soft" onClick={load} disabled={busy}>{t("more")}</button>}
  </div>;
}
