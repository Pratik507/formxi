"use client";

import { ArrowUpRight, RefreshCw, Shield } from "lucide-react";
import { useEffect, useState } from "react";
import { formatDate } from "@/lib/football";
import type { LiveMatch } from "@/lib/types";

export type Feed<T> = { data: T | null; stamp: number; error: boolean; busy?: boolean; retry: () => void };

/** Polls one of our API routes while the tab is visible. */
export function useFeed<T>(url: string | null, interval = 60_000): Feed<T> {
  const [state, setState] = useState<{ url?: string; data: T | null; stamp: number; error: boolean; busy?: boolean }>({ data: null, stamp: 0, error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!url) return;
    const target = url;
    let active = true;
    let running = false;
    let timer: ReturnType<typeof setTimeout>;
    async function run() {
      if (!active || running || document.hidden) return;
      clearTimeout(timer);
      running = true;
      setState((s) => ({ ...(s.url === target ? s : { data: null, stamp: 0, error: false }), url: target, busy: true }));
      try {
        const response = await fetch(target);
        if (!response.ok) throw new Error();
        const { data } = await response.json();
        if (active) setState({ url: target, data, stamp: Date.now(), busy: false, error: false });
      } catch {
        if (active) setState((s) => ({ ...s, busy: false, error: true }));
      } finally {
        running = false;
        if (active && interval) timer = setTimeout(run, interval);
      }
    }
    run();
    document.addEventListener("visibilitychange", run);
    window.addEventListener("online", run);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("online", run);
    };
  }, [url, attempt, interval]);
  const current = url && state.url === url ? state : { data: null, stamp: 0, error: false };
  return { ...current, retry: () => setAttempt((n) => n + 1) };
}

export const scoreText = (m: LiveMatch) => (m.score ? m.score.join(" \u2013 ") : "\u2013");
export const minuteText = (v: number | string | null | undefined) =>
  v == null || v === "" ? "" : /^\d+(?:\+\d*)?$/.test(String(v)) ? v + "\u2032" : String(v);
export const statusText = (m: LiveMatch) => (m.finished ? "FT" : m.live ? minuteText(m.minute) || m.statusText || "Live" : m.statusText || "Scheduled");

export function Credit() {
  return (
    <a className="livecredit" href="https://sportscore.com/" target="_blank" rel="noreferrer nofollow">
      <span>
        Powered by <b>SportScore</b>
      </span>
      <ArrowUpRight size={14} />
    </a>
  );
}

export function Logo({ src, size = 25 }: { src: string | null; size?: number }) {
  const [failed, setFailed] = useState("");
  return src && src !== failed ? (
    <img className="fxlogo" alt="" loading="lazy" width={size} height={size} referrerPolicy="no-referrer" src={src} onError={() => setFailed(src)} />
  ) : (
    <Shield size={size} className="fxshield" />
  );
}

export function Freshness({ feed, zone }: { feed: Feed<unknown>; zone: string }) {
  const [cooling, setCooling] = useState(false);
  useEffect(() => {
    if (!cooling) return;
    const timer = setTimeout(() => setCooling(false), 30_000);
    return () => clearTimeout(timer);
  }, [cooling]);
  return (
    <div className="fxfresh">
      <span role="status">
        {feed.error ? (feed.stamp ? "Refresh failed · Last check " : "Couldn’t load scores") : feed.stamp ? "Checked " : "Checking scores…"}
        {feed.stamp > 0 && formatDate(feed.stamp, zone, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })}
      </span>
      <button
        title="Refresh scores"
        aria-label="Refresh scores"
        disabled={cooling || feed.busy}
        onClick={() => {
          setCooling(true);
          feed.retry();
        }}
      >
        <RefreshCw size={15} className={feed.busy ? "spin" : ""} />
      </button>
    </div>
  );
}
