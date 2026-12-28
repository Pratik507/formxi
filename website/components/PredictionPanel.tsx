"use client";

import { Activity, ChartColumn, ChartPie, Check, ChevronRight, Target, X } from "lucide-react";
import { useState } from "react";
import { outcomeIndex, percent, pickIndex } from "@/lib/football";
import type { Game, GoalMarket, Model, Result } from "@/lib/types";
import { useApp } from "./AppProvider";
import { Kit, Select, TeamForm } from "./ui";

const MARKETS: [GoalMarket, string][] = [
  ["match", "Total goals"],
  ["home", "Home goals"],
  ["away", "Away goals"],
  ["margin", "Winning margin"],
  ["home_by", "Home winning margin"],
  ["away_by", "Away winning margin"],
];
const OUTCOMES = ["Home", "Draw", "Away"];

export function PredictionPanel({ game, result, tab, inspect }: { game: Game; result?: Result; tab: string; inspect: (g: Game) => void }) {
  const { clubs } = useApp();
  const [model, setModel] = useState<Model>("d1");
  const [market, setMarket] = useState<GoalMarket>("match");
  const [line, setLine] = useState(2);
  const probabilities = game[model];
  const choice = pickIndex(probabilities);
  const correct = result && choice === outcomeIndex(result);
  const teams = [game.home, game.away];

  return (
    <aside>
      <section className="panel prediction">
        <div className="line">
          <h2>
            <ChartPie />
            Win probability
          </h2>
          <Select label="Prediction model" value={model} set={(v) => setModel(v as Model)} options={[["d1", "D1"], ["trial", "Ratings"], ["v13", "V13"]]} />
        </div>
        <div className="prob">
          {probabilities.map((p, i) => (
            <div key={i}>
              <span>
                <i className={"dot c" + i} />
                {OUTCOMES[i]}
              </span>
              <b>{percent(p)}</b>
            </div>
          ))}
        </div>
        <div className="split" aria-label="Home, draw, away">
          {probabilities.map((p, i) => (
            <i key={i} className={"c" + i} style={{ width: p * 100 + "%" }} />
          ))}
        </div>
        <div className="pick">
          <div>
            <Target size={18} />
            Model pick
          </div>
          <strong>
            {[game.home, "Draw", game.away][choice]}
            {choice === 1 ? "" : " win"}
          </strong>
        </div>
        {result && (
          <div className={"grade " + (correct ? "good" : "bad")}>
            {correct ? <Check size={16} /> : <X size={16} />}
            {correct ? "Correct prediction" : "Incorrect prediction"}
            <a target="_blank" rel="noreferrer" href={result.source}>
              Result source
            </a>
          </div>
        )}
        {tab === "Match window" && <p className="hint">Pre-match forecast, frozen before kickoff.</p>}
      </section>
      <section className="panel recent">
        <div className="line">
          <h2>
            <Activity />
            Recent form
          </h2>
          <small>Last 10</small>
        </div>
        {teams.map((team) => (
          <div key={team} className="trend">
            <div>
              <Kit name={team} size={21} />
              {team}
            </div>
            <TeamForm form={clubs[team].views[0].form} />
          </div>
        ))}
        <button className="detail" onClick={() => inspect(game)}>
          Full team comparison
          <ChevronRight size={16} />
        </button>
      </section>
      <section className="panel goals">
        <div className="line">
          <h2>
            <ChartColumn />
            Goal forecast
          </h2>
          <small>V13</small>
        </div>
        <div className="xg">
          {teams.map((team, i) => (
            <div key={team}>
              <small>{team}</small>
              <b>
                {game.xg[i].toFixed(2)} <em>goals</em>
              </b>
            </div>
          ))}
        </div>
        <div className="line stat">
          <span>Both teams to score</span>
          <b>{game.btts.toFixed(1)}%</b>
        </div>
        <div className="line stat">
          <span>Over 2.5 goals</span>
          <b>{game.lines.match[2].toFixed(1)}%</b>
        </div>
        <details>
          <summary>More predictions</summary>
          <div className="tools">
            <Select
              label="Goal market"
              options={MARKETS}
              value={market}
              set={(v) => {
                setMarket(v as GoalMarket);
                setLine(v === "match" ? 2 : 0);
              }}
            />
            <Select label="Goal threshold" value={line} set={(v) => setLine(+v)} options={game.lines[market].map((_, i) => [i, i + 0.5] as const)} />
          </div>
          <div className="line stat">
            <span>Over {line + 0.5}</span>
            <b>{game.lines[market][line].toFixed(1)}%</b>
          </div>
          <div className="line stat">
            <span>Under {line + 0.5}</span>
            <b>{(100 - game.lines[market][line]).toFixed(1)}%</b>
          </div>
          <h3>Likely scorelines</h3>
          {game.top.map(([home, away, pct]) => (
            <div key={`${home}-${away}`} className="line stat">
              <span>
                {home} – {away}
              </span>
              <b>{pct.toFixed(1)}%</b>
            </div>
          ))}
          <h3>Double chance · {model === "trial" ? "Ratings" : model.toUpperCase()}</h3>
          {["Draw or away", "Home or away", "Home or draw"].map((name, i) => (
            <div key={name} className="line stat">
              <span>{name}</span>
              <b>{percent(1 - probabilities[i])}</b>
            </div>
          ))}
        </details>
      </section>
      <p className="note">
        Form and goal estimates use data through 25 Dec 2026.{" "}
        {game.reference ? (
          <a target="_blank" rel="noreferrer" href={game.reference}>
            Match source
          </a>
        ) : (
          "Dates are provisional."
        )}
      </p>
    </aside>
  );
}
