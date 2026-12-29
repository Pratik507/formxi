"use client";

import { Activity, ArrowDownLeft, ArrowUpRight, ChartNoAxesCombined, CircleCheck, Clock3, MapPin, UsersRound } from "lucide-react";
import { useRef, useState, type RefObject } from "react";
import { formatDate, kickoffTime, percent, pickIndex } from "@/lib/football";
import type { Incident, LiveMatch, MatchDetail, Player } from "@/lib/types";
import { useApp } from "./AppProvider";
import { Credit, Freshness, Logo, minuteText, scoreText, statusText, useFeed } from "./live-ui";

/** Scorers to show, hiding the list when the events disagree with the score. */
function goalsOf(match: LiveMatch, detail: MatchDetail | null) {
  if (!match.score) return { goals: [] as Incident[], pending: false };
  const [home, away] = match.score;
  const all = (detail?.incidents || []).filter((i) => i.goal);
  const sided = all.filter((i) => i.side);
  const forHome = sided.filter((i) => i.side === "home").length;
  const inconsistent = forHome > home || sided.length - forHome > away || all.length > home + away;
  return { goals: inconsistent ? [] : sided, pending: inconsistent || sided.length !== home + away };
}

function Ball() {
  return (
    <svg aria-label="Goal" width="15" height="15" viewBox="0 0 24 24" fill="var(--lime)">
      <circle cx="12" cy="12" r="11" />
      <path d="M12 7l5 4-2 5H9l-2-5zM12 1v6M1 8l6 3m10 0 6-3M6 21l3-5m9 5-3-5" fill="#10231e" stroke="#10231e" strokeWidth="1.5" />
    </svg>
  );
}

function Scorer({ goal }: { goal: Incident }) {
  return (
    <>
      {goal.who || "Scorer pending"}
      {/own/i.test(goal.type) ? " (OG)" : /pen/i.test(goal.type) ? " (P)" : ""} <b>{minuteText(goal.time)}</b>
    </>
  );
}

function TeamHeads({ m }: { m: MatchDetail }) {
  return (
    <div className="fxpair">
      {m.rosters.map((r, side) => (
        <div key={side} className="fxteamhead">
          <Logo src={m.logos[side]} size={24} />
          <strong>{side ? m.away : m.home}</strong>
          {r.formation && <span>{r.formation}</span>}
        </div>
      ))}
    </div>
  );
}

function PlayerRow({ player, events }: { player: Player; events: Incident[] }) {
  const is = (name: string) => !!name && name.toLowerCase() === player.name.toLowerCase();
  const own = events.filter((e) => is(e.who) || is(e.on) || is(e.off));
  return (
    <div className="fxplayer">
      <span className={"fxnum " + (player.pos === "G" ? "keeper" : "")}>{player.num || "–"}</span>
      <div>
        <b>
          {player.name}
          {player.cap && <em>C</em>}
        </b>
        <div className="fxsubline">
          <small>{({ G: "GK", D: "DEF", M: "MID", F: "FWD" } as Record<string, string>)[player.pos] || player.pos}</small>
          {own.map((e, i) =>
            e.sub ? (
              <span key={i} className={is(e.on) ? "fxon" : "fxoff"} title={is(e.on) ? "Came on" : "Went off"}>
                {is(e.on) ? <ArrowUpRight size={14} /> : <ArrowDownLeft size={14} />}
                {minuteText(e.time)}
              </span>
            ) : e.goal ? (
              <Ball key={i} />
            ) : e.type.toLowerCase().includes("card") ? (
              <i key={i} title={e.type} className={"fxcard " + (/red/i.test(e.type) ? "red" : "")} />
            ) : null,
          )}
        </div>
      </div>
    </div>
  );
}

function Lineups({ m }: { m: MatchDetail }) {
  const xi = useRef<HTMLDivElement>(null);
  const bench = useRef<HTMLDivElement>(null);
  const jump = (ref: RefObject<HTMLDivElement | null>) => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: "start" });
  };
  const confirmed = m.rosters.every((r) => r.confirmed);
  if (!m.rosters.some((r) => r.xi.length || r.subs.length)) {
    return (
      <div className="fxblank">
        <UsersRound size={29} />
        <h3>{m.status === "upcoming" ? "Waiting for team sheets" : "No team sheets supplied"}</h3>
        <p>Starting XIs and benches will appear here if the competition provides them.</p>
      </div>
    );
  }
  return (
    <div className="fxteams" tabIndex={-1} ref={xi}>
      <div className="fxconfirm">
        {confirmed && <CircleCheck size={15} />}
        {confirmed ? "Confirmed starting XIs" : "Partial or unconfirmed team sheets"}
      </div>
      <TeamHeads m={m} />
      {(["xi", "subs"] as const).map((group) => (
        <div key={group} ref={group === "subs" ? bench : null} tabIndex={group === "subs" ? -1 : undefined} className="fxsquad">
          <div className="fxdivider">
            <strong>{group === "xi" ? "Starting XI" : "Bench"}</strong>
            {group === "xi" ? <button onClick={() => jump(bench)}>View bench</button> : <button onClick={() => jump(xi)}>Back to starting XI</button>}
          </div>
          {group === "subs" && (
            <div className="fxbenchclubs">
              <TeamHeads m={m} />
            </div>
          )}
          <div className="fxpair">
            {m.rosters.map((r, side) => {
              const events = m.incidents.filter((i) => i.side === (side ? "away" : "home"));
              return (
                <div key={side}>{r[group].length ? r[group].map((p, i) => <PlayerRow key={i} player={p} events={events} />) : <p className="hint">Unavailable</p>}</div>
              );
            })}
          </div>
        </div>
      ))}
      {m.rosters.some((r) => r.coach) && (
        <>
          <div className="fxdivider">Coaches</div>
          <div className="fxpair">
            {m.rosters.map((r, side) => (
              <p key={side} className="hint">
                {r.coach || "—"}
              </p>
            ))}
          </div>
        </>
      )}
      <div className="fxlegend">
        <span>
          <ArrowUpRight size={15} />
          Came on
        </span>
        <span>
          <ArrowDownLeft size={15} />
          Went off
        </span>
        <span>C · Captain</span>
      </div>
    </div>
  );
}

function Timeline({ m }: { m: MatchDetail }) {
  if (!m.incidents.length) return <p className="hint">No match events reported yet.</p>;
  return (
    <div className="fxtimeline">
      {m.incidents.map((e, i) => (
        <div key={i}>
          <strong>{minuteText(e.time) || "–"}</strong>
          <div>
            {e.goal ? <Ball /> : e.sub ? <ArrowUpRight className="fxon" size={18} /> : /card/i.test(e.type) ? <i className={"fxcard " + (/red/i.test(e.type) ? "red" : "")} /> : <Activity size={15} />}
          </div>
          <div>
            <small>
              {e.type}
              {e.side ? " · " + m[e.side] : ""}
            </small>
            <b>{e.sub ? (e.on || "Substitute") + " on" : e.who || "Player pending"}</b>
            {e.sub && e.off && <small>{e.off} off</small>}
          </div>
          {e.goal && e.at.every((v) => v != null) && <b>{e.at.join(" – ")}</b>}
        </div>
      ))}
    </div>
  );
}

function Stats({ m }: { m: MatchDetail }) {
  return (
    <div className="fxstats">
      <div className="line">
        <b>{m.home}</b>
        <b>{m.away}</b>
      </div>
      {m.stats.length ? (
        m.stats.map((s, i) => (
          <div key={i}>
            <div className="line">
              <b>
                {s.h}
                {s.unit}
              </b>
              <span>{s.label}</span>
              <b>
                {s.a}
                {s.unit}
              </b>
            </div>
            <div className="fxmeter">
              <i style={{ width: (100 * s.h) / (s.h + s.a || 1) + "%" }} />
              <i style={{ width: (100 * s.a) / (s.h + s.a || 1) + "%" }} />
            </div>
          </div>
        ))
      ) : (
        <p className="hint">Match statistics are unavailable.</p>
      )}
      {m.referee && <small>Referee · {m.referee}</small>}
    </div>
  );
}

const TABS = [
  ["Lineups", UsersRound],
  ["Timeline", Activity],
  ["Stats", ChartNoAxesCombined],
] as const;

export function MatchDetails({ id, item, zone, listStamp, listError }: { id: string; item?: LiveMatch; zone: string; listStamp: number; listError: boolean }) {
  const { games } = useApp();
  const feed = useFeed<MatchDetail>(`/api/matches/${id}`, 45_000);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("Lineups");
  const raw = feed.data;
  const matches = raw && (!item || (raw.id === item.id && raw.home === item.home && raw.away === item.away));
  const detail = matches ? raw : null;
  // Prefer whichever of the list entry and the detail response is more current.
  const match = detail?.finished ? detail : item?.finished ? item : detail && (!item || feed.stamp >= listStamp || listError) ? detail : item;

  if (!match) {
    return (
      <div className="panel empty">
        <Credit />
        <h2>{feed.error ? "Match details unavailable" : "Opening match…"}</h2>
        {feed.error && (
          <button className="bright" onClick={feed.retry}>
            Try again
          </button>
        )}
      </div>
    );
  }

  const { goals, pending } = goalsOf(match, detail);
  const forecast = games.find((g) => g.id === match.fixtureId);
  const stale = feed.error && (!item || listError || !item.live) && !match.finished;

  return (
    <article className="panel fxmatch">
      <div className="fxstage">
        <div className="fxstagehead">
          <span>
            <Logo src={match.leagueLogo} size={21} />
            {match.competition}
          </span>
          <span>{formatDate(match.start, zone, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</span>
        </div>
        <div className="fxscore">
          {[match.home, match.away].map((team, side) => (
            <div key={side}>
              <Logo size={67} src={match.logos[side]} />
              <h2>{team}</h2>
            </div>
          ))}
          <div className="fxcentre">
            <span className={match.live && !stale ? "fxminute" : ""}>
              {stale ? (
                "Last update"
              ) : match.live ? (
                <>
                  <span aria-hidden="true" className="fxdot" />
                  {statusText(match)}
                </>
              ) : (
                statusText(match)
              )}
            </span>
            <strong>{match.score ? scoreText(match) : match.status === "upcoming" ? kickoffTime(match, zone) : "–"}</strong>
            {match.live && match.statusText && !stale && match.statusText !== match.minute && <small>{match.statusText}</small>}
          </div>
        </div>
        {goals.length > 0 && (
          <div className="fxgoals">
            {goals.map((goal, i) => (
              <div key={i}>
                <span>{goal.side === "home" ? <Scorer goal={goal} /> : null}</span>
                <Ball />
                <span>{goal.side === "away" ? <Scorer goal={goal} /> : null}</span>
              </div>
            ))}
          </div>
        )}
        {pending && <p className="fxpending">{detail ? "Some scorer details are pending." : "Waiting for scorer details."}</p>}
        {detail?.venue && (
          <small className="fxvenue">
            <MapPin size={13} />
            {detail.venue}
          </small>
        )}
      </div>
      <div className="fxsource">
        <Credit />
        <Freshness feed={feed} zone={zone} />
      </div>
      {forecast && (
        <div className="fxfrozen">
          <span>
            <Clock3 size={14} />
            Pre-match D1
          </span>
          <span>
            {[match.home, "Draw", match.away][pickIndex(forecast.d1)]}
            {pickIndex(forecast.d1) !== 1 ? " win" : ""} · {percent(Math.max(...forecast.d1))}
          </span>
        </div>
      )}
      <div className="tabs">
        {TABS.map(([name, Icon]) => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>
      {(feed.error || (raw && !matches)) && (
        <p className="fxnotice">
          {detail ? "Details could not refresh. Showing the previous update." : "Match details are unavailable. The scoreboard updates separately."} <button onClick={feed.retry}>Retry</button>
        </p>
      )}
      {detail ? tab === "Lineups" ? <Lineups m={detail} /> : tab === "Timeline" ? <Timeline m={detail} /> : <Stats m={detail} /> : !feed.error && !raw && <p className="hint">Loading player and match details…</p>}
    </article>
  );
}
