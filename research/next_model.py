"""D1 features plus pre-match odds and recent shots on target, on D1's fixtures.
Run from the repository root:
  python3 -m research.next_model path/to/Matches.csv
Data: github.com/xgabora/Club-Football-Match-Data-2000-2025 (data/Matches.csv)
"""
import csv
import math
import sys
from collections import Counter, defaultdict, deque
from itertools import groupby

from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from research.backtest import KEYS, LEAGUES, features, history, label, score

FIXES = {'Nottm Forest': "Nott'm Forest", 'MGladbach': "M'gladbach", 'Eintracht Frankfurt': 'Ein Frankfurt'}
CODES = {'E0': 39, 'SP1': 140, 'D1': 78, 'I1': 135, 'F1': 61}

market = []
with open(sys.argv[1], encoding='utf-8-sig') as f:
    for r in csv.DictReader(f):
        d = r['MatchDate']
        if r['Division'] in CODES and '2018-07' <= d < '2025-07' and r['FTHome']:
            year = int(d[:4]) - (int(d[5:7]) < 7)
            # The 2019/20 season finished in July and August 2020.
            if '2020-07' <= d < '2020-09':
                year = 2019
            for side in ('HomeTeam', 'AwayTeam'):
                r[side] = FIXES.get(r[side], r[side])
            market.append((year, CODES[r['Division']], d, r))

# Mean shots on target (for, against) over each club's previous 10 matches.
form = defaultdict(lambda: deque(maxlen=10))
shots = {}
market.sort(key=lambda m: m[2])
for _, day in groupby(market, key=lambda m: m[2]):
    day = list(day)
    for _, league, _, r in day:
        row = []
        for side in ('HomeTeam', 'AwayTeam'):
            q = form[league, r[side]]
            row += [sum(v[i] for v in q) / len(q) if q else 4.3 for i in (0, 1)]
        shots[id(r)] = row
    for _, league, _, r in day:
        if r['HomeTarget'] and r['AwayTarget']:
            h, a = float(r['HomeTarget']), float(r['AwayTarget'])
            form[league, r['HomeTeam']].append((h, a))
            form[league, r['AwayTeam']].append((a, h))

# Link club names between the two sources using shared dates and scores.
raw = history()
by_result = defaultdict(list)
for year, league, d, r in market:
    by_result[year, league, d, int(float(r['FTHome'])), int(float(r['FTAway']))].append(r)
votes = defaultdict(Counter)
for (year, league), games in raw.items():
    for g in games:
        for r in by_result[year, league, g[0], g[3], g[4]]:
            votes[league, g[1]][r['HomeTeam']] += 1
            votes[league, g[2]][r['AwayTeam']] += 1
names = {k: v.most_common(1)[0][0] for k, v in votes.items()}
lookup = {(y, l, r['HomeTeam'], r['AwayTeam']): r for y, l, _, r in market}

xs = features(raw, 2018, audit=True)
rows, missing, differ = [], Counter(), []
for year in range(2018, 2025):
    for league in LEAGUES:
        for g in raw[year, league]:
            r = lookup.get((year, league, names.get((league, g[1])), names.get((league, g[2]))))
            if not r or not r['OddHome']:
                missing[year] += 1
                continue
            if (int(float(r['FTHome'])), int(float(r['FTAway']))) != g[3:5]:
                differ.append((g[0], g[1], g[2], g[3:5], r['FTHome'], r['FTAway']))
                continue
            inv = [1 / float(r[k]) for k in ('OddHome', 'OddDraw', 'OddAway')]
            p = [v / sum(inv) for v in inv]
            base = [xs[g[-1]][k] for k in KEYS]
            odds = [math.log(v) for v in p]
            rows.append((year, label(g), p, base, odds, shots[id(r)], (year, league, *g[1:3])))
print('Unmatched by season:', dict(missing))
print('Score differs between sources (fixtures dropped):', differ)


def logistic():
    return make_pipeline(StandardScaler(), LogisticRegression(C=.01, max_iter=3000))


def boosted():
    return HistGradientBoostingClassifier(learning_rate=.02, max_iter=200, max_depth=3,
                                          min_samples_leaf=100, early_stopping=False, random_state=0)


MODELS = {
    'Bookmaker odds alone': None,
    'D1 features + odds': (logistic, lambda r: r[3] + r[4]),
    'D1 features + odds + shots': (logistic, lambda r: r[3] + r[4] + r[5]),
    'Boosted trees, same inputs': (boosted, lambda r: r[3] + r[4] + r[5]),
}
for name, spec in MODELS.items():
    results = []
    for year in (2023, 2024):
        train = [r for r in rows if r[0] < year]
        test = [r for r in rows if r[0] == year]
        if spec:
            make, x = spec
            model = make().fit([x(r) for r in train], [r[1] for r in train])
            probs = model.predict_proba([x(r) for r in test]).tolist()
        else:
            probs = [r[2] for r in test]
        results += [(r[1], p) for r, p in zip(test, probs)]
    s = score(results)
    strong = score([(k, p) for k, p in results if max(p) >= .70])
    print(f"{name}: {s['correct']}/{s['n']} = {s['accuracy']}%, log loss {s['log_loss']} | "
          f">=70% confidence: {strong.get('accuracy')}% on {strong['n']} matches")

# D1 on exactly the fixtures compared above, fitted the same way as backtest.py.
from research.backtest import fit, probabilities

tested = {r[6] for r in rows if r[0] >= 2023}
d1 = features(raw, 2022)
results = []
for year in (2023, 2024):
    train = [(y, l, g, d1[g[-1]], label(g)) for y in range(2022, year)
             for l in LEAGUES for g in raw[y, l]]
    model = fit(train, KEYS, .007)
    results += [(label(g), probabilities(model, d1[g[-1]]))
                for l in LEAGUES for g in raw[year, l] if (year, l, *g[1:3]) in tested]
s = score(results)
print(f"D1 on the same fixtures: {s['correct']}/{s['n']} = {s['accuracy']}%, log loss {s['log_loss']}")

# Selective picks: choose the confidence cutoff on 2023/24, then check it on 2024/25.
per_year = {}
for year in (2023, 2024):
    train = [r for r in rows if r[0] < year]
    model = logistic().fit([r[3] + r[4] for r in train], [r[1] for r in train])
    test = [r for r in rows if r[0] == year]
    per_year[year] = list(zip([r[1] for r in test],
                              model.predict_proba([r[3] + r[4] for r in test]).tolist()))
for step in range(40, 81):
    cut = step / 100
    picked = score([(k, p) for k, p in per_year[2023] if max(p) >= cut])
    if picked['accuracy'] >= 70:
        check = score([(k, p) for k, p in per_year[2024] if max(p) >= cut])
        print(f"Cutoff {cut:.0%}: 2023/24 {picked['accuracy']}% on {picked['n']}; "
              f"2024/25 {check['accuracy']}% on {check['n']} of {len(per_year[2024])}")
        break
