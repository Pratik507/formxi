"use client";

import { Activity, ChartNoAxesCombined, Clock3, History, Info } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LEAGUE_IDS, LEAGUES, percent, score } from "@/lib/football";
import type { Model, Reports } from "@/lib/types";
import { useApp } from "./AppProvider";
import { PageTitle, Select } from "./ui";

const MODELS: [Model, string][] = [
  ["d1", "D1"],
  ["trial", "Ratings"],
  ["v13", "V13 baseline"],
];
const RULES = [
  ["daily", "Daily D1"],
  ["blend", "Blend"],
  ["frozen", "Every 37 days"],
] as const;

function Table({ head, rows }: { head: string[]; rows: [string, ...(string | number)[]][] }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, i) => (
                <td key={i}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ModelStats({ reports }: { reports: Reports }) {
  const router = useRouter();
  const { games, results } = useApp();
  const [league, setLeague] = useState(0);
  const rules = league ? reports.backtest.league[league] : reports.backtest.all;
  const metrics = reports.experiments.metrics.filter((m) => m.season === "all" && String(m.league) === String(league || "all"));
  const shown = games.filter((g) => !league || g.league === league);
  const d1 = score(shown, results, "d1");
  const confident = score(shown.filter((g) => results[g.id] && Math.max(...g.d1) >= 0.7), results, "d1");

  return (
    <>
      <PageTitle title="Model stats" />
      <div className="stats">
        <section className="panel content">
          <div className="line">
            <h2>
              <ChartNoAxesCombined />
              Forecast history
            </h2>
            <Select label="Scored league" value={league} set={(v) => setLeague(+v)} options={[0, ...LEAGUE_IDS].map((id) => [id, LEAGUES[id] || "All leagues"] as const)} />
          </div>
          <div className="metrics">
            {[
              ["D1 accuracy", percent(d1.accuracy)],
              ["Correct", d1.correct],
              ["Incorrect", d1.n - d1.correct],
              ["Pending", shown.length - d1.n],
            ].map(([label, value]) => (
              <div key={label}>
                <small>{label}</small>
                <b>{value}</b>
              </div>
            ))}
          </div>
          <p>
            Interim results for {d1.n} of {shown.length} registered matches. Each model predicted the same fixtures before kickoff.
          </p>
          <Table
            head={["Model", "Correct", "Accuracy", "Log loss", "Brier"]}
            rows={MODELS.map(([model, name]) => {
              const s = score(shown, results, model);
              return [name, `${s.correct} / ${s.n}`, percent(s.accuracy), s.loss?.toFixed(4) ?? "—", s.brier?.toFixed(4) ?? "—"];
            })}
          />
          <p>
            High confidence only (D1 ≥70%) · {confident.correct}/{confident.n} correct · {percent(confident.accuracy)} accuracy · {percent(d1.n ? confident.n / d1.n : null)} of scored games.
          </p>
          <button className="bright" onClick={() => router.push("/?tab=Results")}>
            View all results
          </button>
        </section>
        <section className="panel content">
          <h2>
            <History />
            Historical development
          </h2>
          <p>
            Across all five leagues in 2023/24 and 2024/25, D1 picked the correct home win, draw or away win in <strong>1,858 of 3,502 matches (53.06%)</strong>. An opponent-adjusted form feature got one extra match right but increased log loss from 0.9828 to 0.9851. The original model remains in use.
          </p>
          <p>Separately, D1 reached 275/372 (73.92%) in games with at least 70% predicted probability. That subset covered only 10.62% of matches. The 70% overall target remains unverified.</p>
        </section>
        <section className="panel content">
          <h2>
            <Activity />
            Attack and defence test
          </h2>
          <p>{LEAGUES[league] || "All five leagues"} · 2023/24 and 2024/25 development seasons. Each team’s scoring and defending rates use only earlier match days, with more weight on recent opponents and results.</p>
          <Table
            head={["Method", "Correct", "Accuracy", "Log loss", "Brier"]}
            rows={metrics.map((m) => [m.method === "D1" ? "Daily D1" : "D1 + scoring rates", `${m.correct} / ${m.n}`, m.accuracy.toFixed(3) + "%", m.log_loss.toFixed(5), m.brier.toFixed(5)])}
          />
          <p>Across all leagues, the trial corrected 10 misses but lost 9 correct picks. The probability scores got slightly worse. D1 remains the default.</p>
          <details>
            <summary>Confidence &amp; coverage</summary>
            <p>The trial reached 278/376 (73.94%) on its ≥70% subset. This covered 10.74% of games. D1 also got 278 right on those same games. Over all 3,502 matches the estimated accuracy difference was +0.029 percentage points, with a 95% block bootstrap interval from −0.118 to +0.159. The 2025/26 holdout and the live register were excluded.</p>
          </details>
        </section>
        <section className="panel content">
          <h2>
            <Clock3 />
            How often should ratings update?
          </h2>
          <p>
            Development sample · {LEAGUES[league] || "All leagues"} · {rules.n.toLocaleString("en-US")} games. The blend keeps 75% of the daily probabilities and 25% from the start of each 37-day period.
          </p>
          <Table
            head={["Update rule", "Correct", "Accuracy", "Log loss", "Brier"]}
            rows={RULES.map(([key, name]) => [name, rules[key].correct, rules[key].accuracy.toFixed(2) + "%", rules[key].log_loss.toFixed(4), rules[key].brier.toFixed(4)])}
          />
          <p>
            In this sample, blending corrected {rules.gains} daily misses and lost {rules.losses} correct picks. Across all five leagues the blend cost nine correct picks, so it stays out of the forecast register.
          </p>
          <details>
            <summary>Confidence &amp; uncertainty</summary>
            <p>Across all leagues, the estimated change was −0.26 percentage points. The 95% interval was −0.44 to −0.06 points from 10,000 paired resamples of 37-day periods within each season. The blend’s ≥70% subset covered 362 of 3,502 fixtures (10.34%). Both daily and blended predictions got 267 of those 362 right (73.76%). This is a development comparison only.</p>
          </details>
        </section>
        <section className="panel content">
          <h2>
            <Info />
            Method &amp; data
          </h2>
          <p>The three models’ forecasts for 260 fixtures were locked on 25 December 2026 at 23:04 UTC. This forecast window runs from 26 December through 31 January. D1 tracks changes in team strength. Ratings is a separate challenger. V13 models scorelines and supplies the extra goal estimates. Each model picks its highest-probability outcome. Lower log loss and Brier scores reward better probability estimates.</p>
          <p>Team form uses 744 previous league results. All forecast inputs are frozen for this test. No lineup adjustments are applied. Unmatched scores stay pending. A conflicting score cannot overwrite a saved result. The 2025/26 holdout is closed.</p>
          <p>
            While the site is in use, its server checks{" "}
            <a target="_blank" href="https://github.com/openfootball/football.json" rel="noreferrer">
              OpenFootball
            </a>{" "}
            for outstanding full-time results after each local match day, about every 30 minutes per league. Updates can be delayed. See each fixture for available schedule and result sources. The live board uses SportScore for scores, events and team sheets. Scheduled windows can include games that have yet to start. The live board cannot update the forecast register.
          </p>
          <p>Guest bookmarks are stored in this browser. Remove them with the same bookmark control. Squad files are processed in memory in your browser.</p>
        </section>
      </div>
    </>
  );
}
