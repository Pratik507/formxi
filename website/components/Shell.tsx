"use client";

import { CircleCheck, Info, Moon, Sun, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { formatDate, score } from "@/lib/football";
import { useApp } from "./AppProvider";

const SECTIONS = [
  { path: "/", label: "Match centre" },
  { path: "/live", label: "Live scores" },
  { path: "/teams", label: "Team form" },
  { path: "/squad", label: "Squad lab" },
  { path: "/stats", label: "Model stats" },
];
const SAVED = { path: "/saved", label: "Saved" };

function Dismissable({ text }: { text: string }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="toast">
      <Info size={18} />
      {text}
      <button aria-label="Dismiss" onClick={() => setOpen(false)}>
        <X size={15} />
      </button>
    </div>
  );
}

function toggleTheme() {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  // A cookie lets the server render the chosen theme, so there is no flash on load.
  document.cookie = `theme=${root.dataset.theme}; path=/; max-age=31536000; samesite=lax`;
}

/** True once the page is scrolled. Two thresholds stop it flickering at the boundary. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled((was) => scrollY > (was ? 6 : 28));
    check();
    addEventListener("scroll", check, { passive: true });
    return () => removeEventListener("scroll", check);
  }, []);
  return scrolled;
}

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const scrolled = useScrolled();
  const pathname = usePathname();
  const { games, results, saved, notice, resultsNote, sample } = useApp();
  const section = "/" + (pathname.split("/")[1] ?? "");
  const scored = score(games, results, "d1").n;
  const observed = Object.values(results).map((r) => r.observed);

  const navItem = ({ path, label }: (typeof SECTIONS)[number]) => (
    <button key={path} className={"navitem " + (section === path ? "on" : "")} aria-current={section === path ? "page" : undefined} onClick={() => router.push(path)}>
      {label}
      {path === "/saved" && saved.length > 0 && <b>{saved.length}</b>}
    </button>
  );

  return (
    <div id="app">
      <header className={scrolled ? "shrunk" : undefined}>
        <div className="wrap mast">
          <button className="brand" aria-label="FormXI" onClick={() => router.push("/")}>
            <span>
              Form<span className="numerals">XI</span>
            </span>
          </button>
          <nav aria-label="Sections">{SECTIONS.map(navItem)}</nav>
          <div className="account">
            {navItem(SAVED)}
            <button className="theme" onClick={toggleTheme} aria-label="Switch between light and dark theme" title="Light or dark">
              <Moon size={17} className="moon" />
              <Sun size={17} className="sun" />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer className="wrap">
        <div>
          <p>Beta. Forecasts were locked on 25 December 2026 and kickoff times may change.</p>
          <p>
            {scored} of {games.length} matches scored
            {observed.length > 0 && <>, results up to {formatDate(Math.max(...observed), "UTC", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} UTC</>}.
          </p>
          {sample && <p>Showing bundled sample data. No database is connected, so results do not update.</p>}
        </div>
        <div>
          <button onClick={() => router.push("/stats")}>Method &amp; data</button>
          <a href="https://github.com/openfootball/football.json" target="_blank" rel="noreferrer">
            OpenFootball
          </a>
        </div>
      </footer>
      <div className="toasts" role="status">
        {notice && (
          <div className="toast" key={notice}>
            <CircleCheck size={18} />
            {notice}
            {saved.length > 0 && pathname !== "/saved" && <button onClick={() => router.push("/saved")}>View saved</button>}
          </div>
        )}
        {resultsNote && <Dismissable key={resultsNote} text={resultsNote} />}
      </div>
    </div>
  );
}
