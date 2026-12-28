"use client";

import { Bookmark, ChartNoAxesCombined, Info, LayoutGrid, Radio, ShieldHalf, UsersRound } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { formatDate, score } from "@/lib/football";
import { useApp } from "./AppProvider";

const SECTIONS = [
  { path: "/", label: "Match centre", icon: LayoutGrid },
  { path: "/live", label: "Live scores", icon: Radio },
  { path: "/teams", label: "Team form", icon: ShieldHalf },
  { path: "/squad", label: "Squad lab", icon: UsersRound },
  { path: "/stats", label: "Model stats", icon: ChartNoAxesCombined },
];
const SAVED = { path: "/saved", label: "Saved", icon: Bookmark };

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { games, results, saved, notice, resultsNote } = useApp();
  const section = "/" + (pathname.split("/")[1] ?? "");
  const scored = score(games, results, "d1").n;
  const observed = Object.values(results).map((r) => r.observed);

  const navItem = ({ path, label, icon: Icon }: (typeof SECTIONS)[number]) => (
    <button key={path} className={"navitem " + (section === path ? "on" : "")} aria-current={section === path ? "page" : undefined} onClick={() => router.push(path)}>
      <Icon size={17} />
      {path === "/live" && <span aria-hidden="true" className="fxdot" />}
      {label}
      {path === "/saved" && saved.length > 0 && <b>{saved.length}</b>}
    </button>
  );

  return (
    <div id="app">
      <header>
        <div className="wrap mast">
          <button className="brand" aria-label="FormXI" onClick={() => router.push("/")}>
            <img src="/favicon.svg" width="36" height="36" alt="" />
            <span>
              Form<span className="numerals">XI</span>
            </span>
          </button>
          <nav aria-label="Sections">{SECTIONS.map(navItem)}</nav>
          <div className="account">{navItem(SAVED)}</div>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer className="wrap">
        <div>
          <p>
            <Info size={15} /> Beta · Forecasts locked 25 Dec 2026 · Times may change
          </p>
          <p>
            {observed.length > 0 && <>Results through {formatDate(Math.max(...observed), "UTC", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} UTC · </>}
            {scored} of {games.length} scored
          </p>
          {resultsNote && <p>{resultsNote}</p>}
        </div>
        <div>
          <button onClick={() => router.push("/stats")}>Method &amp; data</button>
          <a href="https://github.com/openfootball/football.json" target="_blank" rel="noreferrer">
            OpenFootball
          </a>
        </div>
      </footer>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
