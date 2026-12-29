"use client";

// Custom select, date picker, side drawer and endless-scroll sentinel.
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";

/** A popover in the browser's top layer, placed under its button, so scrolling panels never clip it. */
function usePopover() {
  const anchor = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => panel.current?.hidePopover(), []);

  const place = useCallback(() => {
    const a = anchor.current?.getBoundingClientRect();
    const p = panel.current;
    if (!a || !p) return;
    p.style.minWidth = `${a.width}px`;
    const { offsetWidth: w, offsetHeight: h } = p;
    const below = a.bottom + 6 + h <= innerHeight || a.top < h + 6;
    p.style.top = `${below ? a.bottom + 6 : a.top - h - 6}px`;
    p.style.left = `${Math.max(8, Math.min(a.left, innerWidth - w - 8))}px`;
  }, []);

  useEffect(() => {
    if (!open) return;
    place();
    const follow = (e: Event) => {
      if (!panel.current?.contains(e.target as Node)) place();
    };
    addEventListener("scroll", follow, true);
    addEventListener("resize", place);
    return () => {
      removeEventListener("scroll", follow, true);
      removeEventListener("resize", place);
    };
  }, [open, place]);

  return { anchor, panel, open, setOpen, close, place };
}

type Option = readonly [string | number, string];

export function Select({
  label,
  value,
  set,
  options,
  icon,
  search,
}: {
  label: string;
  value: string | number;
  set: (v: string) => void;
  /** A function is only called once the list is open. */
  options: readonly Option[] | (() => readonly Option[]);
  icon?: ReactNode;
  /** Text shown on the button when options are lazy. */
  search?: { placeholder: string; current: string };
}) {
  const { anchor, panel, open, setOpen, close, place } = usePopover();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const all = typeof options === "function" ? (open ? options() : []) : options;
  const needle = query.trim().toLowerCase();
  const shown = needle ? all.filter(([, name]) => name.toLowerCase().includes(needle)) : all;
  const current = search?.current ?? all.find(([v]) => String(v) === String(value))?.[1] ?? "";

  useEffect(() => {
    if (!open) return;
    place();
    panel.current?.querySelector<HTMLElement>("input, [role=listbox]")?.focus({ preventScroll: true });
    panel.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
  }, [open, place, panel]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, listId]);

  function choose(v: string | number) {
    set(String(v));
    close();
    anchor.current?.focus();
  }
  function keys(e: KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (shown.length ? (i + step + shown.length) % shown.length : 0));
    } else if (e.key === "Enter" && shown[active]) {
      e.preventDefault();
      choose(shown[active][0]);
    }
  }

  return (
    <>
      <button ref={anchor} type="button" className="select" aria-label={`${label}: ${current}`} aria-haspopup="listbox" aria-expanded={open} popoverTarget={listId}>
        {icon}
        <span>{current}</span>
        <ChevronDown size={15} />
      </button>
      <div
        ref={panel}
        id={listId}
        popover="auto"
        className="menu"
        onKeyDown={keys}
        onToggle={(e) => {
          const opening = e.newState === "open";
          setOpen(opening);
          if (opening) {
            setQuery("");
            setActive(0);
          }
        }}
      >
        {open && (
          <>
            {search && (
              <input
                className="menusearch"
                value={query}
                placeholder={search.placeholder}
                aria-label={search.placeholder}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
              />
            )}
            <div role="listbox" aria-label={label} tabIndex={-1} className="menulist" aria-activedescendant={`${listId}-${active}`}>
              {shown.map(([v, name], i) => {
                const chosen = String(v) === String(value);
                return (
                  <div key={v} id={`${listId}-${i}`} role="option" aria-selected={chosen} className={i === active ? "hover" : ""} onPointerMove={() => setActive(i)} onClick={() => choose(v)}>
                    <span>{name}</span>
                    {chosen && <Check size={15} />}
                  </div>
                );
              })}
              {!shown.length && <p>No matches</p>}
            </div>
          </>
        )}
      </div>
    </>
  );
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (day: string) => new Date(day + "T00:00:00Z");
const format = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(utc(day));

/** Calendar for a YYYY-MM-DD value in UTC. */
export function DatePicker({ label, value, set, today }: { label: string; value: string; set: (day: string) => void; today: string }) {
  const { anchor, panel, open, setOpen, close, place } = usePopover();
  const [month, setMonth] = useState(value.slice(0, 7));
  const id = useId();
  const first = utc(`${month}-01`);
  const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const shift = (by: number) => setMonth(iso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + by, 1))).slice(0, 7));
  useEffect(() => {
    if (open) place();
  }, [open, month, place]);

  return (
    <>
      <button ref={anchor} type="button" className="select" aria-label={`${label}: ${format(value, { dateStyle: "long" })}`} aria-expanded={open} popoverTarget={id}>
        <CalendarDays size={16} />
        <span>{format(value, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
        <ChevronDown size={15} />
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        className="menu calendar"
        onToggle={(e) => {
          const opening = e.newState === "open";
          setOpen(opening);
          if (opening) setMonth(value.slice(0, 7));
        }}
      >
        <div className="calhead">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)}>
            <ChevronLeft size={16} />
          </button>
          <strong>{format(`${month}-01`, { month: "long", year: "numeric" })}</strong>
          <button type="button" aria-label="Next month" onClick={() => shift(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="calgrid">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
            <small key={d}>{d}</small>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={"pad" + i} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, "0")}`;
            return (
              <button
                type="button"
                key={day}
                aria-label={format(day, { dateStyle: "long" })}
                aria-pressed={day === value}
                className={day === today ? "today" : ""}
                onClick={() => {
                  set(day);
                  close();
                }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** Side panel on the right. Escape, the backdrop and the close button all dismiss it. */
export function Drawer({ title, dialog, children }: { title: string; dialog: RefObject<HTMLDialogElement | null>; children: ReactNode }) {
  return (
    <dialog ref={dialog} className="drawer" aria-label={title} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div>
        <div className="line">
          <h2>{title}</h2>
          <button type="button" className="iconbtn" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Calls onReach whenever the end of a list comes near the screen. Remounts per count, so it keeps filling. */
export function ScrollMore({ count, onReach }: { count: number; onReach: () => void }) {
  return <Sentinel key={count} onReach={onReach} />;
}

function Sentinel({ onReach }: { onReach: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const reach = useRef(onReach);
  reach.current = onReach;
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        reach.current();
      },
      { rootMargin: "400px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className="sentinel" aria-hidden="true" />;
}
