"use client";

import { ArrowLeftRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { dayLabel, isoDay, kickoffTime, LEAGUE_IDS, LEAGUES, normalise, outcomeIndex, pickIndex, score, STATUSES, statusOf, zoneName, type Status } from "@/lib/football";
import type { Game, LiveMatch } from "@/lib/types";
import { useApp } from "./AppProvider";
import { ScrollMore } from "./controls";
import { Odds } from "./Odds";
import { Credit, Logo, scoreText, statusText, useFeed, type Feed } from "./live-ui";
import { PredictionPanel } from "./PredictionPanel";
import { BookmarkButton, Kit, PageTitle, SearchBox, ZoneSelect } from "./ui";

function LiveBar({ feed, league }: { feed: Feed<LiveMatch[]>; league: number }) {
  const router = useRouter();
  const matches = feed.data || [];
  const first = matches.find((m) => !league || m.lg === league);
  return (
    <div className="pulseBar">
      <button onClick={() => router.push("/live")} className="fxpulse">
        {!feed.error && matches.length > 0 ? `${matches.length} live now` : "Live scores"}
      </button>
      {first && !feed.error ? (
        <button className="pulseGame" onClick={() => router.push(`/live/${first.id}`)}>
          <span className="plclub">
            <Logo src={first.logos[0]} size={18} />
            {first.home}
          </span>
          <strong>{scoreText(first)}</strong>
          <span className="plclub">
            {first.away}
            <Logo src={first.logos[1]} size={18} />
          </span>
          <span className="plmin">{statusText(first)}</span>
        </button>
      ) : (
        <span className="plnone">{feed.error ? "The live feed is unavailable right now." : feed.data ? "Nothing in play for this selection." : "Checking matches…"}</span>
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
  const sheet = useRef<HTMLDivElement>(null);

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
    // Narrow screens show the match sheet below the coupon.
    if (matchMedia("(max-width: 900px)").matches) requestAnimationFrame(() => sheet.current?.scrollIntoView({ block: "start" }));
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
      <div className="filters" role="group" aria-label="Filter competitions">
        {[0, ...LEAGUE_IDS].map((id) => (
          <button
            key={id}
            aria-pressed={league === id}
            onClick={() => {
              setLeague(id);
              reset();
            }}
          >
            {LEAGUES[id] || "All leagues"}
          </button>
        ))}
      </div>
      {!savedOnly && <LiveBar feed={feed} league={league} />}
      <div className={"dashboard " + (game ? "" : "single")}>
        <section className="schedule">
          <div className="tabs">
            {(Object.keys(groups) as Status[])
              .filter((s) => s !== "Awaiting" || groups[s].length || s === tab)
              .map((s) => (
                <button
                  key={s}
                  aria-pressed={s === tab}
                  onClick={() => {
                    setTab(s);
                    reset();
                  }}
                >
                  {s}
                  <i>{groups[s].length}</i>
                </button>
              ))}
          </div>
          {tab === "Match window" && <p className="hint">This includes scheduled windows. Only matches marked live have a confirmed in-play feed. Select one for scorers and lineups.</p>}
          {tab === "Awaiting" && <p className="hint">Scheduled date or match window passed. Waiting for a full-time result.</p>}
          {!game && (
            <div className="empty">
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
            const choice = pickIndex(g.d1);
            const actual = result ? outcomeIndex(result) : -1;
            const goals = match ? match.score : result ? [result.home, result.away] : null;
            return (
              <div key={g.id}>
                {(!i || day !== dayLabel(list[i - 1], zone)) && (
                  <div className="day">
                    <b>{day}</b>
                  </div>
                )}
                <div className={"row " + (g.id === game?.id ? "current" : "")}>
                  <button className="game" aria-pressed={g.id === game?.id} onClick={() => pick(g)}>
                    <span className="kick">
                      <span className={match ? "fxminute" : ""}>{match ? statusText(match) : result ? "Full time" : g.start ? kickoffTime(g, zone) : "Time TBC"}</span>
                      <small>{LEAGUES[g.league]}</small>
                    </span>
                    <span className="sides">
                      {[g.home, g.away].map((team, side) => (
                        <span key={team}>
                          <Kit name={team} size={20} />
                          <span>{team}</span>
                          <b>{goals?.[side]}</b>
                        </span>
                      ))}
                    </span>
                    <Odds p={g.d1} pick={choice} actual={actual} />
                    <span className={"outcome " + (result ? (actual === choice ? "good" : "bad") : "")}>{result ? (actual === choice ? "Correct" : "Missed") : ""}</span>
                  </button>
                  <BookmarkButton game={g} />
                </div>
              </div>
            );
          })}
          {count < list.length && <ScrollMore count={count} onReach={() => setCount((n) => n + 12)} />}
          {game && <p className="key">D1 model chances. The filled card is its pick; a gold ring marks what actually happened.</p>}
        </section>
        {game && (
          <div className="sheet" ref={sheet}>
            <div className="matchcard">
              <div className="hero-top">
                <span>
                  {LEAGUES[game.league]}, {dayLabel(game, zone, false)}
                </span>
                <BookmarkButton game={game} />
              </div>
              <div className="versus">
                {[game.home, game.away].map((team, i) => (
                  <div key={team} className={"club club" + i}>
                    <Kit name={team} size={52} />
                    <h2>{team}</h2>
                  </div>
                ))}
                <div className="vs">
                  <strong>{gameLive ? scoreText(gameLive) : gameResult ? `${gameResult.home}–${gameResult.away}` : game.start ? kickoffTime(game, zone) : "TBC"}</strong>
                  <small>
                    {gameLive ? `Live, ${statusText(gameLive)}` : gameResult ? "Full time" : !game.start ? "Time to be confirmed" : `Kickoff, ${zoneName(zone)}`}
                  </small>
                </div>
              </div>
              {gameLive ? (
                <button className="compare" onClick={() => router.push(`/live/${gameLive.id}`)}>
                  Scorers and lineups
                </button>
              ) : (
                <button className="compare" onClick={() => compare(game)}>
                  <ArrowLeftRight size={16} />
                  Compare teams
                </button>
              )}
            </div>
            <PredictionPanel key={game.id} game={game} result={gameResult} tab={tab} inspect={compare} />
          </div>
        )}
      </div>
    </>
  );
}
