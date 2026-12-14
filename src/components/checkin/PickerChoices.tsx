"use client";

import { Check, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import type { ZoneOption } from "@/lib/checkin/timezone-options";
import { PickerHeader } from "./PickerField";

export type ScheduleChoice = { value: string; label: string };

function usePickerList(ref: RefObject<HTMLUListElement | null>, options: readonly { value: string }[], initial: string, centered = false) {
  const id = useId();
  const [active, setActive] = useState(initial);
  const index = Math.max(0, options.findIndex(({ value }) => value === active));
  const activeId = options.length ? `${id}-${index}` : undefined;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const list = ref.current;
      const item = list?.children[index];
      if (!list || !(item instanceof HTMLElement)) return;
      const start = item.offsetTop;
      const end = start + item.offsetHeight;
      if (centered) list.scrollTop = start - (list.clientHeight - item.offsetHeight) / 2;
      else if (start < list.scrollTop) list.scrollTop = start;
      else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [centered, index, options, ref]);

  function onKey(event: KeyboardEvent, choose: (value: string) => void) {
    if (!options.length) return;
    if (event.key === "Enter" || (centered && event.key === " ")) {
      event.preventDefault();
      choose(options[index].value);
      return;
    }
    let next = index;
    if (event.key === "ArrowDown") next = Math.min(index + 1, options.length - 1);
    else if (event.key === "ArrowUp") next = Math.max(index - 1, 0);
    else if (centered && event.key === "Home") next = 0;
    else if (centered && event.key === "End") next = options.length - 1;
    else return;
    event.preventDefault();
    setActive(options[next].value);
  }

  return { id, index, activeId, setActive, onKey };
}

function Choice({ id, active, selected, mark = true, onChoose, children }: {
  id: string; active: boolean; selected: boolean; mark?: boolean; onChoose: () => void; children: ReactNode;
}) {
  return (
    <li role="option" id={id} aria-selected={selected} data-interactive
      onMouseDown={(event) => event.preventDefault()} onClick={onChoose}
      className={cn("flex min-h-control min-w-0 cursor-pointer items-center justify-between gap-3 rounded-control px-3 py-2",
        selected && "bg-bg-warm", active && "ring-2 ring-inset ring-coral")}>
      {children}
      {selected && mark && <Check aria-hidden="true" className="size-5 shrink-0 text-active-tab" />}
    </li>
  );
}

const listClasses = "relative flex max-h-picker-list min-w-0 flex-col gap-1 overflow-y-auto overscroll-contain px-1 py-1";

export function TimeChoices({ title, options, value, initial, clock = false, onSave, onClose }: {
  title: string; options: ScheduleChoice[]; value: string; initial?: string;
  clock?: boolean;
  onSave: (value: string) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLUListElement>(null);
  const list = usePickerList(ref, options, initial ?? value, true);
  function choose(option: string) {
    setDraft(option);
    list.setActive(option);
  }

  return (
    <>
      <PickerHeader title={title} done onClose={() => { onSave(draft); onClose(); }} />
      <ul ref={ref} role="listbox" tabIndex={0} data-picker-focus aria-label={title}
        aria-activedescendant={list.activeId} onKeyDown={(event) => list.onKey(event, choose)}
        className={listClasses}>
        {options.map(({ value: option, label }, index) => (
          <Choice key={option} id={`${list.id}-${index}`} selected={draft === option}
            active={list.index === index} mark={false} onChoose={() => choose(option)}>
            <span className={cn("min-w-0 flex-1 text-center font-bold tabular", clock && "font-display text-xl",
              clock && draft === option && "text-2xl font-heavy")}>{label}</span>
          </Choice>
        ))}
      </ul>
    </>
  );
}

type ZoneCatalog = typeof import("@/lib/checkin/timezone-options");

export function ZoneChoices({ title, value, detected, onSave, onClose }: {
  title: string; value: string; detected: string;
  onSave: (value: string) => void; onClose: () => void;
}) {
  const t = useTranslations("checkin.pickers");
  const [catalog, setCatalog] = useState<ZoneCatalog | null>();
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  useEffect(() => {
    let open = true;
    import("@/lib/checkin/timezone-options")
      .then((module) => { if (open) setCatalog(module); })
      .catch(() => { if (open) setCatalog(null); });
    return () => { open = false; };
  }, [attempt]);
  const options = useMemo(() => catalog?.zoneOptions(value, detected) ?? [], [catalog, detected, value]);
  const matches = useMemo(() => options.filter((option) => catalog?.matchZone(option, query)), [catalog, options, query]);
  const ref = useRef<HTMLUListElement>(null);
  const list = usePickerList(ref, matches, value);

  function choose(option: string) {
    onSave(option);
    onClose();
  }
  const detectedCity = options.find((option) => option.value === detected)?.city;
  return (
    <>
      <PickerHeader title={title} onClose={onClose} />
      <div className="relative flex min-w-0 items-center">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 size-5 text-text-muted" />
        <Input type="search" role="combobox" aria-label={t("search")} placeholder={t("search")}
          data-picker-focus aria-autocomplete="list" aria-expanded={matches.length > 0} aria-controls={list.id}
          aria-activedescendant={list.activeId} autoComplete="off" value={query} className="ps-10"
          onChange={(event) => { setQuery(event.target.value); list.setActive(""); }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
            list.onKey(event, choose);
          }} />
      </div>
      {detectedCity && <p className="text-sm font-bold text-text-muted">{t("detectedCity", { city: detectedCity })}</p>}
      {catalog === null && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-alert-text">{t("loadFailed")}</p>
          <Button type="button" variant="secondary" onClick={() => {
            setCatalog(undefined);
            setAttempt((count) => count + 1);
          }}>{t("retry")}</Button>
        </div>
      )}
      {catalog === undefined && <div aria-busy="true" className="grid gap-3">
        <p role="status" className="text-sm text-text-muted">{t("loading")}</p>
        <div aria-hidden="true" className="skeleton-block h-control rounded-control bg-surface-soft" />
        <div aria-hidden="true" className="skeleton-block h-control rounded-control bg-surface-soft" />
      </div>}
      {catalog && !matches.length && <p role="status" className="text-sm text-text-muted">{t("noMatches")}</p>}
      <ul ref={ref} id={list.id} role="listbox" hidden={!matches.length} aria-label={t("timezones")} aria-busy={catalog === undefined}
        className={listClasses}>
        {matches.map((option, index) => (
          <Choice key={option.value} id={`${list.id}-${index}`} selected={value === option.value}
            active={list.index === index} onChoose={() => choose(option.value)}>
            <ZoneLabel option={option} />
          </Choice>
        ))}
      </ul>
    </>
  );
}

function ZoneLabel({ option }: { option: ZoneOption }) {
  const region = [...new Set([option.country, option.abbreviation, option.offset].filter(Boolean))].join(" · ");
  return (
    <span className="min-w-0 wrap-anywhere">
      <strong>{option.city}</strong>
      {region && <> <span className="ms-1 text-sm text-text-muted">{region}</span></>}
    </span>
  );
}
