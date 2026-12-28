"""Local FormXI API. Registered forecasts and hypothetical scenarios are separate."""
import json
from datetime import date
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from models.forecast import LEAGUES, OUTCOMES, scenario

frontend = Path(__file__).resolve().parents[1] / "frontend"
dist = frontend / "dist"
book = json.loads((frontend / "book.json").read_text(encoding="utf-8"))
fields = ("id", "league", "day", "home", "away", "start", "d1", "trial", "v13",
          "xg", "btts", "lines", "top")
# Use a field allowlist. Never include sources, result labels or the grade cache.
register = {g["id"]: {k: g[k] for k in fields} for g in book["games"]}
if len(register) != len(book["games"]):
    raise RuntimeError("Duplicate fixture IDs")

app = FastAPI(title="FormXI", version="16.4.0")
League = Literal[39, 61, 78, 135, 140]
Club = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=90)]
Goals = Annotated[int, Field(ge=0, le=50, strict=True)]


class Teams(BaseModel):
    model_config = ConfigDict(extra="forbid")
    day: date
    home: Club
    away: Club


class Result(Teams):
    home_goals: Goals
    away_goals: Goals


class Scenario(Teams):
    league: League
    history: list[Result] = Field(min_length=1, max_length=4000)


@app.get("/health")
def health():
    return {"status": "ok", "fixtures": len(register), "recorded": book["recorded"]}


@app.get("/api/fixtures")
def fixtures(league: int | None = None):
    """Return published fixtures. League codes are 39, 140, 78, 135 and 61."""
    if league is not None and league not in LEAGUES:
        raise HTTPException(422, "Unsupported league")
    return [{k: g[k] for k in ("id", "league", "day", "home", "away", "start")}
            for g in register.values() if league is None or g["league"] == league]


@app.get("/api/predict")
def predict(fixture_id: str):
    """Read a locked forecast. All three outcome vectors use home, draw, away order."""
    game = register.get(fixture_id)
    if game is None:
        raise HTTPException(404, "Unknown registered fixture")
    p = game["d1"]
    return {**game, "recorded": book["recorded"], "pick": OUTCOMES[p.index(max(p))]}


@app.post("/api/simulate")
def simulate(request: Scenario):
    """Estimate probabilities from caller-supplied league history, without saving."""
    try:
        p = scenario(request.league, request.day, request.home, request.away,
                     ((r.day, r.home, r.away, r.home_goals, r.away_goals)
                      for r in request.history))
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return {"registered": False, "model": "D1", "pick": OUTCOMES[p.index(max(p))],
            "probabilities": dict(zip(OUTCOMES, p)), "matches_supplied": len(request.history)}


if (dist / "index.html").is_file():
    @app.get("/", response_class=HTMLResponse, include_in_schema=False)
    def dashboard():
        page = (dist / "index.html").read_text(encoding="utf-8")
        return page.replace("</head>", '<meta name="formxi-api" content="/api"></head>')

    app.mount("/", StaticFiles(directory=dist), name="dashboard")
