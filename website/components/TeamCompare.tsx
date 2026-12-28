"use client";

import { ArrowLeftRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LEAGUES } from "@/lib/football";
import type { ClubView } from "@/lib/types";
import { useApp } from "./AppProvider";
import { Kit, PageTitle, Select, TeamForm } from "./ui";

const ROWS: [string, (v: ClubView) => number][] = [
  ["Matches", (v) => v.form.length],
  ["Wins", (v) => v.form.split("W").length - 1],
  ["Draws", (v) => v.form.split("D").length - 1],
  ["Losses", (v) => v.form.split("L").length - 1],
  ["Goals scored", (v) => v.gf],
  ["Goals conceded", (v) => v.ga],
  ["Goal difference", (v) => v.gf - v.ga],
  ["Clean sheets", (v) => v.cs],
  ["Both scored", (v) => v.btts],
];

export function TeamCompare({ home, away }: { home?: string; away?: string }) {
  const { clubs } = useApp();
  const router = useRouter();
  const [venue, setVenue] = useState("0");
  const first = home && clubs[home] ? home : "Coventry City";
  const second = away && clubs[away] && away !== first ? away : first === "Chelsea" ? "Coventry City" : "Chelsea";
  const teams = [first, second];
  const [a, b] = teams.map((t) => clubs[t].views[+venue]);
  const choose = (index: number, team: string) =>
    router.replace(`/teams?${new URLSearchParams({ home: index ? first : team, away: index ? team : second })}`, { scroll: false });

  return (
    <>
      <PageTitle title="Team form" />
      <section className="panel content teams">
        <div className="line">
          <h2>
            <ArrowLeftRight />
            Compare teams
          </h2>
          <Select label="Venue" value={venue} set={setVenue} options={[["0", "All venues"], ["1", "Home only"], ["2", "Away only"]]} />
        </div>
        <div className="teamselect">
          {teams.map((team, i) => (
            <div key={i}>
              <Kit name={team} size={82} />
              <Select
                label={"Team " + (i + 1)}
                value={team}
                set={(v) => choose(i, v)}
                options={Object.keys(clubs)
                  .sort()
                  .filter((c) => c !== teams[1 - i])
                  .map((c) => [c, c] as const)}
              />
              <span>{LEAGUES[clubs[team].league]}</span>
              <TeamForm form={clubs[team].views[+venue].form} />
            </div>
          ))}
        </div>
        {ROWS.map(([label, value]) => (
          <div key={label} className="versusrow">
            <b>{value(a)}</b>
            <span>{label}</span>
            <b>{value(b)}</b>
          </div>
        ))}
        <p className="note">Latest 10 league matches at the selected venue through 25 December 2026, oldest to newest. Fewer appear where there are fewer recorded games.</p>
      </section>
    </>
  );
}
