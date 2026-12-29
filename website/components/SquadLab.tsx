"use client";

import { Download, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { MAX_CSV_BYTES, parseSquad, POSITIONS, project, STATS, type Squad } from "@/lib/squad";
import { Drawer } from "./controls";
import { PageTitle, Select } from "./ui";

const LEADER_LABELS = ["Goals", "Assists", "Shots on target"];

export function SquadLab() {
  const [squad, setSquad] = useState<(Squad & { example: boolean }) | null>(null);
  const [error, setError] = useState("");
  const [teamIndex, setTeamIndex] = useState(0);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [noDoubtful, setNoDoubtful] = useState(false);
  const [venue, setVenue] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const help = useRef<HTMLDialogElement>(null);

  async function open(file: File | null) {
    try {
      if (file && file.size > MAX_CSV_BYTES) throw new Error("Choose a CSV under 500 KB.");
      const text = file ? await file.text() : await (await fetch("/squad-example.csv")).text();
      setSquad({ ...parseSquad(text), example: !file });
      setTeamIndex(0);
      setExcluded([]);
      setNoDoubtful(false);
      setVenue("");
      setSelected(null);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const team = squad?.teams[teamIndex];
  const view = team && project(team, excluded, noDoubtful, venue);
  const player = view?.players.find((p) => p.id === selected);

  return (
    <>
      <PageTitle title="Squad lab" />
      <div className="stats">
        <section className="panel content">
          <h2>
            Starting XI &amp; player analysis
          </h2>
          <p>Use a team sheet to compare recent appearances and see who could start if a player misses the match. Files stay in your browser. These scenarios are separate from scored predictions.</p>
          <div className="actions">
            <input
              hidden
              type="file"
              accept=".csv,text/csv"
              ref={input}
              onChange={(e) => {
                if (e.target.files?.[0]) open(e.target.files[0]);
                e.target.value = "";
              }}
            />
            <button className="bright" onClick={() => input.current?.click()}>
              <Upload size={16} />
              Open squad CSV
            </button>
            <button className="outline" onClick={() => open(null)}>
              Try fictional example
            </button>
            <a href="/squad-example.csv" download>
              <Download size={16} />
              CSV template
            </a>
          </div>
          {error && (
            <p role="alert" className="bad">
              {error}
            </p>
          )}
          <button className="link" onClick={() => help.current?.showModal()}>
            How the projection works
          </button>
          <Drawer title="How the projection works" dialog={help}>
            <p>Use one match day and a row for each earlier appearance. Give each player a unique ID and use the same availability status for all their rows. Missing stats stay unknown. Only use information available before kickoff.</p>
            <p>Starts and minutes across ten team games determine the lineup, with more weight on recent matches. Injured, suspended and unavailable players sit out. Doubtful players receive a 30% weight reduction. Seven formations are compared. Venue filters apply to individual form within the last ten appearances.</p>
          </Drawer>
        </section>
        {squad && view && (
          <>
            <section className="panel content">
              <div className="line">
                <h2>
                  {squad.example ? "Fictional example" : "Local scenario"} · {squad.day}
                </h2>
                <Select
                  label="Squad"
                  options={squad.teams.map((t, i) => [i, t.name] as const)}
                  value={teamIndex}
                  set={(v) => {
                    setTeamIndex(+v);
                    setSelected(null);
                  }}
                />
              </div>
              <div className="squads">
                <div className="field">
                  <strong>Projected XI, {view.shape || "Incomplete"}</strong>
                  {view.xi.length ? (
                    [...POSITIONS].reverse().map((pos) => (
                      <div key={pos}>
                        {view.xi
                          .filter((p) => p.pos === pos)
                          .map((p) => (
                            <button key={p.id} onClick={() => setSelected(p.id)}>
                              <b>
                                {p.name
                                  .split(" ")
                                  .map((w) => w[0])
                                  .join("")
                                  .slice(0, 2)}
                              </b>
                              {p.name.split(" ").pop()}
                            </button>
                          ))}
                      </div>
                    ))
                  ) : (
                    <p>Too few eligible players for a full formation.</p>
                  )}
                </div>
                <div>
                  <h3>Availability</h3>
                  <label>
                    <input type="checkbox" checked={noDoubtful} onChange={(e) => setNoDoubtful(e.target.checked)} /> Exclude doubtful players
                  </label>
                  {view.players
                    .filter((p) => p.blocked || p.status === "Doubtful" || p.status === "Unknown")
                    .map((p) => (
                      <div key={p.id} className="line stat">
                        {p.name}
                        <b>{excluded.includes(p.id) ? "Excluded" : p.status}</b>
                      </div>
                    ))}
                  <p className="note">Statuses come from the file. Select a player in the table to see individual games or simulate an absence.</p>
                  {excluded.length > 0 && (
                    <button className="outline" onClick={() => setExcluded([])}>
                      Reset exclusions
                    </button>
                  )}
                </div>
              </div>
            </section>
            <section className="panel content">
              <div className="line">
                <h2>Last 10 appearances</h2>
                <Select label="Player venue" value={venue} set={setVenue} options={[["", "All venues"], ["home", "Home"], ["away", "Away"]]} />
              </div>
              <div className="leads">
                {view.leaders.map((p, i) => (
                  <div key={i}>
                    <small>{LEADER_LABELS[i]}</small>
                    <b>{p?.name || "Insufficient data"}</b>
                    {p && (
                      <span>
                        {p[STATS[i]].hits} of {p[STATS[i]].n} games
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <p className="note">Leaders among projected starters with at least three recorded games. Ranked by how often they recorded the event, with small samples adjusted toward 50%.</p>
              {player && (
                <div className="player">
                  <div className="line">
                    <h3>
                      {player.name} · {player.status}
                    </h3>
                    <button className="outline" onClick={() => setSelected(null)}>
                      Close
                    </button>
                  </div>
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          {["Date", "Opponent", "Min", "Goals", "Assists", "On target"].map((h) => (
                            <th key={h}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {player.history.map((a) => (
                          <tr key={a.day}>
                            <td>{a.day}</td>
                            <td>{a.opponent || "—"}</td>
                            <td>{a.minutes}</td>
                            {STATS.map((s) => (
                              <td key={s}>{a[s] ?? "—"}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!player.history.length && <p>No appearances in this filter.</p>}
                </div>
              )}
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {["Player", "Role", "Games", "Goals", "Assists", "On target", "Exclude"].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {view.players.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <button
                            className="link"
                            onClick={() => {
                              setSelected(p.id);
                              requestAnimationFrame(() => document.querySelector(".player")?.scrollIntoView({ block: "center" }));
                            }}
                          >
                            {p.name}
                          </button>
                        </td>
                        <td>
                          {p.pos}
                          {view.xi.includes(p) ? " · XI" : ""}
                        </td>
                        <td>{p.history.length}</td>
                        {STATS.map((s) => (
                          <td key={s}>{p[s].total ?? "—"}</td>
                        ))}
                        <td>
                          <input
                            type="checkbox"
                            aria-label={"Exclude " + p.name}
                            disabled={p.blocked && !excluded.includes(p.id)}
                            checked={p.blocked}
                            onChange={(e) => setExcluded(e.target.checked ? [...excluded, p.id] : excluded.filter((x) => x !== p.id))}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
}
