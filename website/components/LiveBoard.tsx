"use client";

import { ArrowLeft, CalendarDays, ChevronRight, Earth, Radio } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { COMPETITIONS, COMPETITION_IDS, isMatchId } from "@/lib/competitions";
import { isoDay, kickoffTime, LEAGUES, normalise } from "@/lib/football";
import type { LiveMatch } from "@/lib/types";
import { useApp } from "./AppProvider";
import { Credit, Freshness, Logo, scoreText, statusText, useFeed } from "./live-ui";
import { MatchDetails } from "./MatchDetails";
import { PageTitle, SearchBox, Select, ZoneSelect } from "./ui";

function FixtureList({ items, selected, onPick, zone, error }: { items: LiveMatch[]; selected?: string; onPick: (id: string) => void; zone: string; error: boolean }) {
  return items.map((m, i) => (
    <div key={m.id}>
      {items[i - 1]?.competition !== m.competition && (
        <div className="fxleague">
          <Logo src={m.leagueLogo} size={19} />
          {m.competition}
        </div>
      )}
      <button className="fxfixture" aria-pressed={selected === m.id} onClick={() => onPick(m.id)} aria-label={`${m.home} vs ${m.away}, ${m.score ? scoreText(m) + ", " : ""}${error ? "Last update" : statusText(m)}`}>
        <span className={m.live && !error ? "fxminute" : ""}>{m.status === "upcoming" ? kickoffTime(m, zone) : m.live && error ? "Last" : statusText(m)}</span>
        <span className="fxsides">
          {[m.home, m.away].map((team, side) => (
            <span key={side}>
              <Logo src={m.logos[side]} size={22} />
              <span>{team}</span>
              <b className={m.live && !error ? "fxminute" : ""}>{m.score?.[side] ?? "–"}</b>
            </span>
          ))}
        </span>
        <ChevronRight size={15} />
      </button>
    </div>
  ));
}

export function LiveBoard() {
  const { zone, now } = useApp();
  const pathname = usePathname();
  const pathId = pathname.split("/")[2];
  const id = isMatchId(pathId) ? pathId : "";
  const [mode, setMode] = useState<"live" | "date">("live");
  const [competition, setCompetition] = useState(39);
  const [topOnly, setTopOnly] = useState(false);
  const [query, setQuery] = useState("");
  const today = isoDay(now, "UTC");
  const [date, setDate] = useState(today);
  const [count, setCount] = useState(35);
  const details = useRef<HTMLDivElement>(null);

  const liveFeed = useFeed<LiveMatch[]>("/api/live");
  const dateFeed = useFeed<LiveMatch[]>(mode === "date" ? `/api/fixtures?competition=${competition}&date=${date}` : null, date < today ? 300_000 : 90_000);
  const feed = mode === "live" ? liveFeed : dateFeed;

  useEffect(() => {
    if (id) window.scrollTo({ top: 0, behavior: "instant" });
  }, [id]);

  // Native history keeps the list and filters mounted while the URL changes.
  function close() {
    setCount(35);
    if (location.pathname !== "/live") history.replaceState(null, "", "/live");
  }
  function switchMode(next: "live" | "date") {
    close();
    setMode(next);
    setQuery("");
    if (next === "date") setDate(isoDay(Date.now(), "UTC"));
  }
  function pick(next: string) {
    if (next === id) return details.current?.scrollIntoView({ block: "start" });
    history[id ? "replaceState" : "pushState"](null, "", `/live/${next}`);
  }

  const list = useMemo(
    () => (feed.data ?? []).filter((m) => (mode !== "live" || !topOnly || !!LEAGUES[m.lg!]) && normalise(`${m.home} ${m.away} ${m.competition} ${m.country}`).includes(normalise(query))),
    [feed.data, query, topOnly, mode],
  );
  const selected = id || list[0]?.id;

  return (
    <>
      <PageTitle title="Live scores" subtitle="Scores & team sheets">
        <div className="tools">
          <ZoneSelect />
        </div>
      </PageTitle>
      <div className={"fxlayout " + (id ? "fxopen" : "") + (selected ? "" : " fxempty")}>
        <section className="panel fxboard">
          <div className="tabs">
            <button aria-pressed={mode === "live"} onClick={() => switchMode("live")}>
              <Radio size={18} />
              In play {liveFeed.data && !liveFeed.error && <i>{liveFeed.data.length}</i>}
            </button>
            <button aria-pressed={mode === "date"} onClick={() => switchMode("date")}>
              <CalendarDays size={17} />
              By date
            </button>
          </div>
          <div className="fxcontrols">
            {mode === "live" ? (
              <div className="fxswitch">
                {[false, true].map((top) => (
                  <button
                    key={String(top)}
                    aria-pressed={topOnly === top}
                    onClick={() => {
                      setTopOnly(top);
                      close();
                    }}
                  >
                    {top ? (
                      "Top 5 leagues"
                    ) : (
                      <>
                        <Earth size={15} />
                        Worldwide
                      </>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div className="fxdate">
                <Select
                  label="Live competition"
                  value={competition}
                  set={(v) => {
                    setCompetition(Number(v));
                    close();
                  }}
                  options={COMPETITION_IDS.map((c) => [c, COMPETITIONS[c].name] as const)}
                />
                <input
                  aria-label="Fixture date in UTC"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    if (e.target.value) {
                      setDate(e.target.value);
                      close();
                    }
                  }}
                />
              </div>
            )}
            {mode === "date" && (
              <div className="fxdateshort">
                {[-1, 0, 1].map((offset, i) => {
                  const day = isoDay(Date.parse(today) + offset * 864e5, "UTC");
                  return (
                    <button
                      key={day}
                      aria-pressed={day === date}
                      onClick={() => {
                        setDate(day);
                        close();
                      }}
                    >
                      {["Yesterday", "Today", "Tomorrow"][i]}
                    </button>
                  );
                })}
                <small>UTC dates</small>
              </div>
            )}
            <SearchBox
              size={16}
              value={query}
              set={(v) => {
                setQuery(v);
                close();
              }}
              placeholder="Search teams or competitions"
              label="Search live matches"
            />
            <div className="line">
              <Credit />
              <Freshness feed={feed} zone={zone} />
            </div>
          </div>
          {feed.error && (
            <p className="fxnotice">
              Scores unavailable right now. {feed.data ? "Showing the last response. " : ""}Retry or{" "}
              <a href="https://sportscore.com/" target="_blank" rel="noreferrer">
                view the source
              </a>
              .
            </p>
          )}
          {list.length ? (
            <div className="fxlist">
              <FixtureList items={list.slice(0, count)} selected={selected} onPick={pick} zone={zone} error={feed.error} />
              {list.length > count && (
                <button className="more" onClick={() => setCount((n) => n + 35)}>
                  Show more matches · {list.length - count} remaining
                </button>
              )}
            </div>
          ) : (
            <div className="empty">
              <Radio size={32} />
              <h2>
                {feed.error
                  ? "Waiting for the feed"
                  : !feed.data
                    ? "Loading matches…"
                    : query
                      ? "No results for this search"
                      : mode === "date"
                        ? "No fixtures listed"
                        : topOnly
                          ? "No top-five matches in play"
                          : "No live matches listed"}
              </h2>
              {feed.error ? (
                <button className="bright" onClick={feed.retry}>
                  Retry
                </button>
              ) : query ? (
                <button className="bright" onClick={() => setQuery("")}>
                  Clear search
                </button>
              ) : (
                mode === "live" && (
                  <button className="bright" onClick={() => (topOnly ? setTopOnly(false) : switchMode("date"))}>
                    {topOnly ? "See worldwide matches" : "Browse today’s games"}
                  </button>
                )
              )}
            </div>
          )}
        </section>
        {selected && (
          <div className="fxdetails" ref={details}>
            <button
              className="fxback"
              onClick={() => {
                close();
                window.scrollTo(0, 0);
              }}
            >
              <ArrowLeft size={16} />
              All matches
            </button>
            <MatchDetails key={selected} id={selected} item={list.find((m) => m.id === selected)} zone={zone} listStamp={feed.stamp} listError={feed.error} />
          </div>
        )}
      </div>
      <p className="fxfoot">Live scores refresh about once a minute while this page is open. Coverage and match clocks can vary by competition. In-play scores never change a saved pre-match pick.</p>
    </>
  );
}
