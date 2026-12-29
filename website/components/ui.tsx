"use client";

import { Bookmark, Earth, Search } from "lucide-react";
import { useId, type ReactNode } from "react";
import { allZones, zoneName } from "@/lib/football";
import type { Game } from "@/lib/types";
import { useApp } from "./AppProvider";
import { Select } from "./controls";

export { Select };

export function PageTitle({ title, subtitle = "2026/27 season", children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="title">
      <div>
        <h1>{title}</h1>
        <span className="season">{subtitle}</span>
      </div>
      {children}
    </div>
  );
}

export function ZoneSelect() {
  const { zone, setZone } = useApp();
  return <Select label="Time zone" value={zone} set={setZone} icon={<Earth size={16} />} options={allZones} search={{ placeholder: "Search time zones", current: zoneName(zone) }} />;
}

export function SearchBox({ value, set, size = 18, placeholder = "Search teams", label = "Search teams" }: { value: string; set: (v: string) => void; size?: number; placeholder?: string; label?: string }) {
  return (
    <label className="search">
      <Search size={size} />
      <input type="search" value={value} placeholder={placeholder} aria-label={label} onChange={(e) => set(e.target.value)} />
    </label>
  );
}

export function LeagueFlag({ id }: { id: number }) {
  return <span aria-hidden="true" className={"flag f" + id} />;
}

export function TeamForm({ form }: { form: string }) {
  return (
    <span className="form" aria-label={`Last ${form.length} games, oldest first`}>
      {[...form].reverse().map((r, i) => (
        <span key={i} className={r}>
          {r}
        </span>
      ))}
    </span>
  );
}

export function BookmarkButton({ game }: { game: Game }) {
  const { saved, toggleSaved } = useApp();
  const marked = saved.includes(game.id);
  return (
    <button className={"mark " + (marked ? "marked" : "")} aria-label={`${marked ? "Unsave" : "Save"} ${game.home} vs ${game.away}`} aria-pressed={marked} onClick={() => toggleSaved(game.id)}>
      <Bookmark size={19} fill={marked ? "currentColor" : "none"} />
    </button>
  );
}

const SHIRT = "M33 9 L23 12 Q18 13 15 18 L3 38 L18 47 L25 37 L23 84 Q50 90 77 84 L75 37 L82 47 L97 38 L85 18 Q82 13 77 12 L67 9 L59 6 Q50 13 41 6 Z";

/** Shirt drawn from the club's kit code: "base/stripes" or "base+sleeves". */
export function Kit({ name, size = 24 }: { name: string; size?: number }) {
  const { clubs } = useApp();
  const id = "kit" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const code = clubs[name].kit;
  const [base, trim] = code.split(/[+/]/).map((c) => "#" + c);
  return (
    <svg width={size} height={size} viewBox="0 0 100 94" aria-hidden="true" className="kit">
      <defs>
        <clipPath id={id}>
          <path d={SHIRT} />
        </clipPath>
      </defs>
      <path d={SHIRT} fill={base} />
      <g clipPath={`url(#${id})`}>
        {code.includes("/") && <path d="M32 8v82 M50 8v82 M68 8v82" stroke={trim} strokeWidth="9" />}
        {code.includes("+") && <path d="M18 8Q32 15 24 41L17 50 0 39zM82 8Q68 15 76 41L83 50 100 39z" fill={trim} opacity=".94" />}
        <path d="M21 43l-18-10m76 10 18-10M24 81q28 5 52 0" stroke={trim || "white"} strokeWidth="2" fill="none" opacity=".75" />
        <path d="M37 5Q50 29 63 5" fill="#111a2c" stroke={trim || "#e7efff"} strokeWidth="2.5" />
        {size > 35 && (
          <g fill={base[1] === "f" ? "#172539" : "#fff"} opacity=".92">
            <path d="M60 26l4-1 4 1v4q0 3-4 5-4-2-4-5z" />
            <path d="M32 29h7v2h-7z" />
          </g>
        )}
      </g>
      <path d={SHIRT} fill="none" stroke="var(--ink)" strokeOpacity=".45" strokeWidth="2.5" />
    </svg>
  );
}
