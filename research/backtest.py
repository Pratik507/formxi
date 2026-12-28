"""Walk forward through 2023/24 and 2024/25 on identical eligible fixtures."""
import csv
import math
from collections import defaultdict
from pathlib import Path
from statistics import mean

import numpy as np

from models.dynamic_model import Ratings, params
from models.forecast import LEAGUES
from models.rating_model import club, next_season, probabilities, replay

here = Path(__file__).resolve().parent
KEYS = params()['classifier']['features']

def data(end):
    seasons = defaultdict(list)
    with (here/'matches.csv').open(encoding='utf-8') as f:
        for i,r in enumerate(csv.DictReader(f)):
            year = int(r['season'])
            if r['status']!='FT' or year > end:
                continue
            seasons[year,int(r['league'])].append((r['date'],r['home'],r['away'],int(r['hg']),int(r['ag']),i))
    return seasons

def label(g):
    return 0 if g[3]>g[4] else 1 if g[3]==g[4] else 2

def score(rows):
    n=len(rows)
    if n==0:
        return {'n':0}
    correct=sum(p.index(max(p))==k for k,p in rows)
    ll=mean(-math.log(max(p[k],1e-15)) for k,p in rows)
    bs=mean(sum((prob-(i==k))**2 for i,prob in enumerate(p)) for k,p in rows)
    return dict(n=n,correct=correct,incorrect=n-correct,accuracy=round(100*correct/n,3),
                log_loss=round(ll,6),brier=round(bs,6))

def fit(features,keys,C):
    import numpy as np
    from sklearn.linear_model import LogisticRegression
    from sklearn.preprocessing import StandardScaler
    x = [[f[k] for k in keys] for _,_,_,f,_ in features]
    y = [row[-1] for row in features]
    scale = StandardScaler().fit(x)
    lr = LogisticRegression(C=C, max_iter=1200,tol=1e-8).fit(scale.transform(x),y)
    w = lr.coef_/scale.scale_
    model = {'features':keys,'C':C,'weights':w.tolist(),'bias':(lr.intercept_-w@scale.mean_).tolist()}
    assert np.allclose(lr.predict_proba(scale.transform(x[:20])),
                       [probabilities(model,f) for _,_,_,f,_ in features[:20]])
    return model

def history():
    raw=data(2024)
    with (here/'early_matches.csv').open() as f:
        for i,r in enumerate(csv.DictReader(f),1):
            assert int(r['season']) in range(2018,2022) and r['status']=='FT'
            raw[int(r['season']),int(r['league'])].append((r['date'],r['home'],r['away'],int(r['hg']),int(r['ag']),-i))
    return raw

with (here/'resumption.csv').open() as f:
    START={(int(r['league']),r['finished'],r['home'],r['away']):r['first_day'] for r in csv.DictReader(f)}
assert len(START)==3

def kickoff(l,g):
    return START.get((l,*g[:3]),g[0])

def features(raw,start,audit=True):
    xs={}
    for l in LEAGUES:
        dyn=Ratings()
        state={}
        for yr in range(start,2025):
            games=sorted(raw[yr,l])
            assert len({(g[0],club(t)) for g in games for t in g[1:3]})==2*len(games)
            state=next_season(state)
            # Replay an independent prefix for the original kickoff. The
            # main state only observes this result after completion.
            from copy import deepcopy
            frozen={}
            if audit:
                for g in games:
                    day=kickoff(l,g)
                    if day==g[0]:continue
                    assert day<g[0]
                    masked=(day,g[1],g[2],None,None,g[-1])
                    prefix=[v for v in games if v[0]<day]+[masked]
                    first=dict(deepcopy(dyn).season(prefix))[g[-1]]
                    initial=list(replay(deepcopy(state),l,prefix,yr>start))[-1][1]
                    frozen[g[-1]]={**initial,**first}
            extra=dict(dyn.season(games))
            for g,x in replay(state,l,games,yr>start):
                assert g[-1] not in xs
                xs[g[-1]]=frozen.get(g[-1],{**x,**extra[g[-1]]})
    return xs


def evaluate():
    raw = history()
    for name, start in (("D1", 2022), ("Extended", 2018)):
        xs = features(raw, start)
        train, pairs = [], {}
        for year in range(start, 2025):
            if year >= 2023:
                earliest = min(kickoff(l, g) for l in LEAGUES for g in raw[year, l])
                assert max(row[2][0] for row in train) < earliest
                classifier = fit(train, KEYS, .007)
            for league in LEAGUES:
                for game in raw[year, league]:
                    x, y = xs[game[-1]], label(game)
                    if year >= 2023:
                        key = (year, league, *game[1:3])
                        assert key not in pairs
                        pairs[key] = (y, probabilities(classifier, x))
                    train.append((year, league, game, x, y))
        if name == "D1":
            baseline = pairs
        assert len(pairs) == 3502 and pairs.keys() == baseline.keys()
        assert all(v[0] == baseline[k][0] for k, v in pairs.items())
        main = score(list(pairs.values()))
        strong = [k for k, (_, p) in pairs.items() if max(p) >= .70]
        print(name, "development, all eligible", main)
        print("  >=70% confidence only", score([pairs[k] for k in strong]),
              "coverage", f"{len(strong)/len(pairs):.2%}",
              "paired D1 correct", score([baseline[k] for k in strong]).get("correct"))
        yield name, main


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without -O to enable chronology checks")
    for _ in evaluate():
        pass
