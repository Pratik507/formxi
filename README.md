# FormXI

Football forecasts and live match coverage in one dashboard.

[Open FormXI](https://formxi.pages.dev/) · [Follow live matches](https://formxi.pages.dev/#live)

## Explore the dashboard

- **Live scores** — Select a match for goals, substitutions, cards, starting lineups, benches and stats. Use the worldwide feed or focus on the five major European leagues.
- **Match centre** — Compare pre-match win, draw and loss probabilities with goal forecasts for the Premier League, La Liga, Bundesliga, Serie A and Ligue 1.
- **Team form** — Compare recent performances at home and away.
- **Squad lab** — Import a local CSV or try the fictional example to see how player availability changes a projected XI.
- **Model stats** — Follow correct and incorrect picks, coverage, log loss and Brier scores. Saved matches and preferences stay in the current browser.

## How predictions work

FormXI estimates team strength from earlier results and combines dynamic team ratings and Elo features in a multinomial logistic regression. A separate scoreline model uses Poisson probabilities with a Dixon–Coles correction.

The historical development comparison covers 3,502 completed league matches across 2023/24 and 2024/25. D1 picked the correct result in 1,858 of those matches (53.06%). The dashboard tracks the separate 260-match forecast window from 26 December 2026 to 31 January 2027. These forecasts were recorded before kickoff. Live scores and team sheets cannot change a saved pick.

## Data and coverage

[Powered by SportScore](https://sportscore.com/) for live match details. The app checks for full-time results through [OpenFootball](https://github.com/openfootball/football.json) after each match day. Data can be delayed, and some competitions supply only scores. Coverage of live games extends beyond the competitions with model forecasts.

## Run this build

This repository contains the static web release built with React, JavaScript, CSS, Lucide and esbuild. It includes precomputed predictions. Model training runs separately.

Start a local server from the repository root.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [localhost:8080](http://localhost:8080/). Live feeds require internet access.

GitHub Pages can serve the default branch from its root directory. All local assets use relative paths, so the same files work at a domain root and in a project subdirectory.
