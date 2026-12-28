"use client";

import { ArrowLeftRight, ArrowRight, CalendarCheck2, CalendarDays, ChevronRight, Clock3, Earth, History, Radio } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { dayLabel, isoDay, kickoffTime, LEAGUE_IDS, LEAGUES, normalise, outcomeIndex, pickIndex, score, STATUSES, statusOf, TIME_ZONES, type Status } from "@/lib/football";
import type { Game, LiveMatch } from "@/lib/types";
import { useApp } from "./AppProvider";
import { Credit, Logo, scoreText, statusText, useFeed, type Feed } from "./live-ui";
import { PredictionPanel } from "./PredictionPanel";
import { BookmarkButton, Kit, LeagueFlag, PageTitle, SearchBox, ZoneSelect } from "./ui";

const ICONS = { Upcoming: CalendarDays, "Match window": Radio, Results: History, Awaiting: Clock3 };

function LiveBar({ feed, league }: { feed: Feed<LiveMatch[]>; league: number }) {
  const router = useRouter();
  const matches = feed.data || [];
  const first = matches.find((m) => !league || m.lg === league);
  return (
    <div className="pulseBar">
      <button onClick={() => router.push("/live")} className="fxpulse">
        <Radio size={17} />
        Live scores
        {!feed.error && matches.length > 0 && <b>{matches.length}</b>}
      </button>
      {first && !feed.error ? (
        <button className="pulseGame" onClick={() => router.push(`/live/${first.id}`)}>
          <span className="plclub">
            {first.home}
            <Logo src={first.logos[0]} size={21} />
          </span>
          <strong>{scoreText(first)}</strong>
          <span className="plclub">
            <Logo src={first.logos[1]} size={21} />
            {first.away}
          </span>
          <span className="plmin">{statusText(first)}</span>
          <ChevronRight size={16} />
        </button>
      ) : (
        <button className="plnone" onClick={() => router.push("/live")}>
          {feed.error ? "Feed unavailable · Retry" : feed.data ? (league ? "See all competitions" : "View today’s fixtures") : "Checking matches…"} <ArrowRight size={15} />
        </button>
      )}
      <Credit />
    </div>
  );
}

export function MatchBoard({ savedOnly = false, initialTab }: { savedOnly?: boolean; initialTab?: Status }) {
  const router = useRouter();
  const { games, results, now, zone, saved } = useApp();
  const feed = useFeed<LiveMatch[]>("/api/live");
  const [league, setLeague] = useState(0);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Status>(() => {
    const pool = savedOnly ? games.filter((g) => saved.includes(g.id)) : games;
    return initialTab ?? STATUSES.find((s) => pool.some((g) => statusOf(g, results[g.id], now) === s)) ?? "Upcoming";
  });
  const [selected, setSelected] = useState("");
  const [count, setCount] = useState(12);
  const top = useRef<HTMLDivElement>(null);

  const live = useMemo(() => new Map((feed.error ? [] : (feed.data ?? [])).filter((m) => m.fixtureId).map((m) => [m.fixtureId!, m])), [feed.data, feed.error]);

  const groups = useMemo(() => {
    const out: Record<Status, Game[]> = { Upcoming: [], "Match window": [], Awaiting: [], Results: [] };
    const needle = normalise(query);
    const localDay = (g: Game) => (g.start ? isoDay(g.start, zone) : g.date);
    games
      .filter((g) => (!savedOnly || saved.includes(g.id)) && (!league || g.league === league) && normalise(`${g.home} ${g.away} ${LEAGUES[g.league]}`).includes(needle))
      .sort((a, b) => localDay(a).localeCompare(localDay(b)) || (a.start || Infinity) - (b.start || Infinity))
      .forEach((g) => out[live.has(g.id) && !results[g.id] ? "Match window" : statusOf(g, results[g.id], now)].push(g));
    out.Results.reverse();
    return out;
  }, [games, results, now, zone, saved, savedOnly, league, query, live]);

  const list = groups[tab];
  const game = list.find((g) => g.id === selected) || list[0];
  const gameLive = game && live.get(game.id);
  const gameResult = game && results[game.id];

  const reset = () => {
    setCount(12);
    setSelected("");
  };
  const compare = (g: Game) => router.push(`/teams?${new URLSearchParams({ home: g.home, away: g.away })}`);
  function pick(g: Game) {
    const match = live.get(g.id);
    if (match) return router.push(`/live/${match.id}`);
    setSelected(g.id);
    top.current?.scrollIntoView({ behavior: "instant", block: "start" });
  }
  function browseAll() {
    setLeague(0);
    setQuery("");
    reset();
    const allScored = score(games, results, "d1").n === games.length;
    setTab(!savedOnly && !league && !query && !groups.Upcoming.length && allScored ? "Results" : "Upcoming");
    if (savedOnly) router.push("/");
  }

  return (
    <>
      <PageTitle title={savedOnly ? "Saved matches" : "Match centre"}>
        <div className="tools">
          <SearchBox
            value={query}
            set={(v) => {
              setQuery(v);
              reset();
            }}
          />
          <ZoneSelect />
        </div>
      </PageTitle>
      {savedOnly && (
        <p className="info">
          Saved matches stay in this browser on this device. Live data by{" "}
          <a className="livecredit" target="_blank" rel="noreferrer nofollow" href="https://sportscore.com/">
            SportScore
          </a>
          .
        </p>
      )}
      <div className="filters" aria-label="Filter competitions">
        {[0, ...LEAGUE_IDS].map((id) => (
          <button
            key={id}
            aria-pressed={league === id}
            className={league === id ? "active" : ""}
            onClick={() => {
              setLeague(id);
              reset();
            }}
          >
            {id ? <LeagueFlag id={id} /> : <Earth size={17} />}
            {LEAGUES[id] || "All leagues"}
          </button>
        ))}
      </div>
      {!savedOnly && <LiveBar feed={feed} league={league} />}
      <div className={"dashboard " + (game ? "" : "single")} ref={top}>
        {game && (
          <div className="hero">
            <div className="hero-top">
              <span>
                <LeagueFlag id={game.league} />
                {LEAGUES[game.league]}
              </span>
              <BookmarkButton game={game} />
            </div>
            <div className="versus">
              {[game.home, game.away].map((team, i) => (
                <div key={team} className={"club club" + i}>
                  <Kit name={team} size={101} />
                  <h2>{team}</h2>
                </div>
              ))}
              <div className="vs">
                <span>{dayLabel(game, zone, false)}</span>
                <strong>{gameLive ? scoreText(gameLive) : gameResult ? `${gameResult.home} – ${gameResult.away}` : kickoffTime(game, zone)}</strong>
                <small>
                  {gameLive ? `LIVE · ${statusText(gameLive)}` : gameResult ? "FULL TIME" : tab === "Match window" ? "SCHEDULED WINDOW" : game.start ? TIME_ZONES.find(([id]) => id === zone)?.[1] : "LOCAL DATE"}
                </small>
              </div>
            </div>
            {gameLive ? (
              <button className="compare" onClick={() => router.push(`/live/${gameLive.id}`)}>
                <Radio size={16} />
                Scorers &amp; lineups
              </button>
            ) : (
              <button className="compare" onClick={() => compare(game)}>
                <ArrowLeftRight size={16} />
                Compare teams
              </button>
            )}
          </div>
        )}
        {game && <PredictionPanel key={game.id} game={game} result={gameResult} tab={tab} inspect={compare} />}
        <section className="panel schedule">
          <div className="tabs">
            {(Object.keys(groups) as Status[])
              .filter((s) => s !== "Awaiting" || groups[s].length || s === tab)
              .map((s) => {
                const Icon = ICONS[s];
                return (
                  <button
                    key={s}
                    aria-pressed={s === tab}
                    onClick={() => {
                      setTab(s);
                      reset();
                    }}
                  >
                    <Icon size={17} />
                    {s}
                    <i>{groups[s].length}</i>
                  </button>
                );
              })}
          </div>
          {tab === "Match window" && <p className="hint">This includes scheduled windows. Only matches marked live have a confirmed in-play feed. Select one for scorers and lineups.</p>}
          {tab === "Awaiting" && <p className="hint">Scheduled date or match window passed. Waiting for a full-time result.</p>}
          {!game && (
            <div className="empty">
              <CalendarCheck2 size={33} />
              <h2>
                {savedOnly && !saved.length
                  ? "No saved matches yet"
                  : query
                    ? "No matching fixtures"
                    : tab === "Match window"
                      ? "No matches in the current window"
                      : `No ${tab === "Results" ? "results" : "fixtures"} for this view`}
              </h2>
              <p>{savedOnly && !saved.length ? "Use the bookmark next to any match to save it here." : "The forecast register covers 26 December 2026 to 31 January 2027."}</p>
              <button className="bright" onClick={browseAll}>
                Browse matches
              </button>
            </div>
          )}
          {list.slice(0, count).map((g, i) => {
            const day = dayLabel(g, zone);
            const match = live.get(g.id);
            const result = results[g.id];
            const correct = result && outcomeIndex(result) === pickIndex(g.d1);
            return (
              <div key={g.id}>
                {(!i || day !== dayLabel(list[i - 1], zone)) && (
                  <div className="day">
                    <b>{day}</b>
                    <span>{result ? "D1 result" : "D1 pick"}</span>
                  </div>
                )}
                <div className={"row " + (g.id === game.id ? "current" : "")}>
                  <button className="game" aria-pressed={g.id === game.id} onClick={() => pick(g)}>
                    <span className="kick">
                      <LeagueFlag id={g.league} />
                      {match ? statusText(match) : result ? "FT" : g.start ? kickoffTime(g, zone) : "TBC"}
                    </span>
                    <span className="duo">
                      <span>
                        {g.home}
                        <Kit name={g.home} />
                      </span>
                      <em>{match ? scoreText(match) : result ? `${result.home} – ${result.away}` : "vs"}</em>
                      <span>
                        <Kit name={g.away} />
                        {g.away}
                      </span>
                    </span>
                    <span className={"outcome " + (result ? (correct ? "good" : "bad") : "")}>
                      {match ? <span className="fxminute">LIVE</span> : result ? (correct ? "Correct" : "Missed") : `${["Home", "Draw", "Away"][pickIndex(g.d1)]} ${Math.round(Math.max(...g.d1) * 100)}%`}
                    </span>
                  </button>
                  <BookmarkButton game={g} />
                </div>
              </div>
            );
          })}
          {count < list.length && (
            <button className="more" onClick={() => setCount(count + 12)}>
              Show more matches · {list.length - count} remaining
            </button>
          )}
        </section>
      </div>
    </>
  );
}
