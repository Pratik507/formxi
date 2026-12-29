"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { isMatchId } from "@/lib/competitions";
import { isZone } from "@/lib/football";
import type { Dataset, Results } from "@/lib/types";

type App = Omit<Dataset, "results"> & {
  results: Results;
  now: number;
  zone: string;
  setZone: (zone: string) => void;
  saved: string[];
  toggleSaved: (id: string) => void;
  notice: string;
  resultsNote: string;
  sample: boolean;
};

const Context = createContext<App | null>(null);
export const useApp = () => useContext(Context)!;

const SAVED_KEY = "formxi.saves";
const ZONE_KEY = "formxi.zone";

export function AppProvider({ dataset, renderedAt, zones, children }: { dataset: Dataset; renderedAt: number; zones: string[]; children: ReactNode }) {
  const router = useRouter();
  const [results, setResults] = useState(dataset.results);
  const [now, setNow] = useState(renderedAt);
  const [zone, setZoneState] = useState(zones[0]);
  const [saved, setSaved] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [resultsNote, setResultsNote] = useState("");

  // Old static-site links used #live and #live/<id>.
  useEffect(() => {
    if (location.hash === "#live") router.replace("/live");
    else if (location.hash.startsWith("#live/")) {
      const id = location.hash.slice(6);
      router.replace(isMatchId(id) ? `/live/${id}` : "/live");
    }
  }, [router]);

  useEffect(() => {
    const known = new Set(dataset.games.map((g) => g.id));
    const read = () => {
      try {
        const list = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
        setSaved(Array.isArray(list) ? [...new Set<string>(list.filter((id) => known.has(id)))] : []);
      } catch {
        setSaved([]);
      }
    };
    read();
    try {
      const stored = localStorage.getItem(ZONE_KEY);
      if (stored && isZone(stored)) setZoneState(stored);
    } catch {}
    const onStorage = (e: StorageEvent) => {
      if (e.key === SAVED_KEY || e.key === null) read();
    };
    addEventListener("storage", onStorage);
    return () => removeEventListener("storage", onStorage);
  }, [dataset.games, zones]);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetch("/api/results");
        if (!response.ok) throw new Error();
        const body = await response.json();
        if (!active) return;
        setResults(body.results);
        setResultsNote(body.pending ? "Some leagues are awaiting a results update." : "");
      } catch {
        if (active) setResultsNote("Results refresh unavailable. Showing the last saved scores.");
      }
    }
    setNow(Date.now());
    refresh();
    const clock = setInterval(() => setNow(Date.now()), 30_000);
    const poll = setInterval(() => !document.hidden && refresh(), 600_000);
    return () => {
      active = false;
      clearInterval(clock);
      clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setNotice(""), 3400);
    return () => clearTimeout(timer);
  }, [notice]);

  function setZone(next: string) {
    setZoneState(next);
    try {
      localStorage.setItem(ZONE_KEY, next);
    } catch {}
  }

  function toggleSaved(id: string) {
    const adding = !saved.includes(id);
    const next = adding ? [...saved, id] : saved.filter((x) => x !== id);
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      setSaved(next);
      setNotice(adding ? "Saved to this browser" : "Removed from saved matches");
    } catch {
      setNotice("Enable browser storage to save matches.");
    }
  }

  return (
    <Context.Provider value={{ games: dataset.games, clubs: dataset.clubs, results, now, zone, setZone, saved, toggleSaved, notice, resultsNote, sample: !!dataset.sample }}>
      {children}
    </Context.Provider>
  );
}
