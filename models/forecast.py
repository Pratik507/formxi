"""D1 inference on supplied results. No network, API credentials or fitting."""
from collections import defaultdict
from datetime import date
from itertools import chain

from .dynamic_model import Ratings, params
from .rating_model import club, next_season, probabilities, replay

LEAGUES = (39, 140, 78, 135, 61)
OUTCOMES = ("home", "draw", "away")


def season(day):
    return day.year - int(day.month < 7)


def scenario(league, kickoff, home, away, history):
    """Use only completed earlier league dates. Never update the saved register."""
    target = season(kickoff)
    if league not in LEAGUES or target <= params()["trained_through"]:
        raise ValueError("Use a supported league and a season starting in 2025 or later")
    seasons = defaultdict(list)
    participants = set()
    names = set()
    for day, h, a, hg, ag in chain(history, [(kickoff, home, away, None, None)]):
        if day < date(2022, 7, 1) or (hg is not None and day >= kickoff):
            raise ValueError("Results must be from July 2022 onwards and before the fixture day")
        for team in (h, a):
            key = club(team)
            if not key or (day, key) in participants:
                raise ValueError("Check club names and duplicate appearances on a single day")
            participants.add((day, key))
            names.add(key)
        if len(names) > 80:
            raise ValueError("Supply one league per request")
        seasons[season(day)].append((day.isoformat(), h, a, hg, ag, len(participants)))
    first = min(seasons)
    if first == target and len(seasons[first]) == 1:
        raise ValueError("Provide earlier results")
    ratings = Ratings()
    state = {}
    for year in range(first, target + 1):
        if not seasons[year]:
            raise ValueError("A season is missing from the history")
        state = next_season(state)
        rows = sorted(seasons[year])
        extra = dict(ratings.season(rows))
        for game, features in replay(state, league, rows, year > first):
            if game[3] is None:
                if not all(state[club(t)]['last'] or club(t) in ratings.prior for t in (home, away)):
                    raise ValueError("Supply history for both clubs")
                return probabilities(params()["classifier"], {**features, **extra[game[-1]]})
    raise ValueError("Missing fixture")
