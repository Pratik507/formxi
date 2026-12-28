"""PitchLens D1, a frozen logistic model with correlated, time-varying strength.
No runtime NumPy dependency. Predict a full local day before updating a single result.
"""
from functools import lru_cache
from itertools import groupby
import json
from math import sqrt
from pathlib import Path
from .rating_model import club


@lru_cache(maxsize=1)
def params():
    return json.loads(Path(__file__).with_name('dynamic_weights.json').read_text())


class Ratings:
    def __init__(self):
        self.m = [.30]
        self.p = [[.12**2]]
        self.names = {}
        self.active = set()

    def reset(self):
        self.prior = self.active
        self.active = set()
        carry = params()['carry']
        for i in range(1,len(self.m)):
            self.m[i] *= carry
            for j in range(len(self.m)):
                self.p[i][j] *= carry
                self.p[j][i] *= carry
        for i in range(len(self.m)):
            self.p[i][i] += .075 if i else .025**2

    def take(self, name):
        n=club(name)
        if n not in self.names:
            self.names[n]=len(self.m)
            self.m.append(0.)
            for row in self.p:
                row.append(0.)
            self.p.append([0.] * len(self.m))
        i = self.names[n]
        if n not in self.active:
            if n not in self.prior:
                self.m[i] = -.45 if self.prior else 0.
                for j in range(len(self.m)):
                    self.p[i][j]=self.p[j][i]=0.
                self.p[i][i] = .23 if self.prior else .36
            self.active.add(n)
        return i

    def estimate(self,i,j):
        v = [r[0]+r[i]-r[j] for r in self.p]
        return self.m[0]+self.m[i]-self.m[j], v[0]+v[i]-v[j]+params()['noise'], v

    def observe(self,i,j,difference):
        # Sequential conditioning gives the same posterior as the matchday batch
        # update when each game's measurement noise is independent.
        margin, uncertainty, v = self.estimate(i,j)
        cap=params()['cap']
        error=max(-cap,min(cap,difference))-margin
        for k,row in enumerate(self.p):
            gain=v[k]/uncertainty
            self.m[k]+=gain*error
            for t,val in enumerate(v):
                row[t]-=gain*val

    def season(self,games):
        self.reset()
        for day,group in groupby(sorted(games,key=lambda g:g[:3]),key=lambda g:g[0]):
            batch=[]
            for g in group:
                i,j=self.take(g[1]),self.take(g[2])
                if i==j:
                    raise ValueError('Club alias conflict')
                batch.append((g,i,j))
                if g[3] is not None:
                    self.p[i][i]+=params()['drift']
                    self.p[j][j]+=params()['drift']
            for g,i,j in batch:
                margin,variance,_=self.estimate(i,j)
                if g[3] is None:
                    variance+=2*params()['drift']
                yield g[-1],dict(margin_filter=margin,edge=abs(margin),
                                  uncertainty=sqrt(variance),relative=margin/sqrt(variance))
            for g,i,j in batch:
                if g[3] is not None:
                    self.observe(i,j,g[3]-g[4])
