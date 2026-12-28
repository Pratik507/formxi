"""Lightweight 1X2 challenger. Only the offline trainer needs scikit-learn."""
import math
import re
import unicodedata
from datetime import date
from itertools import groupby

# Apply only deterministic mappings. Names are scoped to a single competition.
ALIASES = {
    'bayer 04 leverkusen':'bayer leverkusen','borussia m gladbach':'borussia monchengladbach',
    '1 fc heidenheim 1846':'heidenheim','1 fc union berlin':'union berlin',
    'st pauli 1910':'st pauli','sv werder bremen':'werder bremen','vfl wolfsburg':'wolfsburg',
    'club atletico de madrid':'atletico de madrid','rc celta de vigo':'rc celta',
    'rcd espanyol de barcelona':'rcd espanyol','rayo vallecano de madrid':'rayo vallecano',
    'real betis balompie':'real betis','real sociedad de futbol':'real sociedad',
    'olympique de marseille':'olympique marseille','racing club de lens':'rc lens',
    'rc strasbourg alsace':'rc strasbourg','stade rennais fc 1901':'stade rennais',
    'brighton':'brighton hove albion','brighton hove':'brighton hove albion',
    'newcastle':'newcastle united','west ham':'west ham united','man city':'manchester city',
    'man united':'manchester united','man utd':'manchester united','tottenham':'tottenham hotspur',
    'nott m forest':'nottingham forest','nottm forest':'nottingham forest','wolves':'wolverhampton wanderers',
    'bayern':'bayern munchen','bayern munich':'bayern munchen','dortmund':'borussia dortmund',
    'gladbach':'borussia monchengladbach','m gladbach':'borussia monchengladbach',
    'monchengladbach':'borussia monchengladbach','1 fc koln':'koln','mainz':'1 fsv mainz 05',
    'mainz 05':'1 fsv mainz 05','frankfurt':'eintracht frankfurt','stuttgart':'vfb stuttgart',
    'freiburg':'sc freiburg','hamburg':'hamburger sv','hoffenheim':'tsg 1899 hoffenheim',
    'leverkusen':'bayer leverkusen','atletico madrid':'atletico de madrid','atleti':'atletico de madrid',
    'athletic':'athletic club','athletic bilbao':'athletic club','bilbao':'athletic club',
    'osasuna':'ca osasuna','alaves':'deportivo alaves','celta':'rc celta','celta vigo':'rc celta',
    'espanyol':'rcd espanyol','betis':'real betis','rayo':'rayo vallecano',
    'levante':'levante ud','sociedad':'real sociedad','la real':'real sociedad',
    'inter':'internazionale milano','internazionale':'internazionale milano','inter milan':'internazionale milano',
    'milan':'ac milan','roma':'as roma','atalanta':'atalanta bc','bologna':'bologna fc 1909',
    'cagliari':'cagliari calcio','como':'como 1907','genoa':'genoa cfc','verona':'hellas verona',
    'lazio':'ss lazio','napoli':'ssc napoli','lecce':'us lecce','udinese':'udinese calcio',
    'fiorentina':'acf fiorentina','parma':'parma calcio 1913','sassuolo':'us sassuolo calcio',
    'cremonese':'us cremonese','pisa':'ac pisa 1909','psg':'paris saint germain','paris sg':'paris saint germain',
    'paris':'paris fc','lille':'lille osc','marseille':'olympique marseille','lyon':'olympique lyonnais',
    'lens':'rc lens','strasbourg':'rc strasbourg','rennes':'stade rennais','monaco':'as monaco',
    'nice':'ogc nice','le havre':'le havre ac','brest':'stade brestois 29','angers':'angers sco',
    'auxerre':'aj auxerre','saint etienne':'as saint etienne','mallorca':'rcd mallorca',
}

def club(s):
    s = unicodedata.normalize('NFKD', s.casefold()).encode('ascii','ignore').decode()
    s = re.sub(r'[^a-z0-9]+',' ',s).strip()
    if s == 'paris fc':
        return s
    s = re.sub(r'^(?:afc|fc) | (?:fc|cf|afc|c f)$','',s).strip()
    return ALIASES.get(s,s)


def new_team(promoted):
    return {'elo':[-85.0 if promoted else 0.0]*3, 'attack':0.0, 'defence':0.0,
            'last':[], 'promoted':int(promoted)}


def next_season(state):
    # Retain only clubs in the immediately preceding season.
    out = {}
    for k, t in state.items():
        if not t['last']:
            continue
        out[k] = {'elo':[v*0.83 for v in t['elo']], 'attack':t['attack']*.76,
                  'defence':t['defence']*.76, 'last':[], 'promoted':0}
    if out:
        for i in range(3):
            avg = sum(t['elo'][i] for t in out.values())/len(out)
            for t in out.values():
                t['elo'][i] -= avg
    return out


def features(h,a,day,league):
    def form(team,n,venue=None):
        selected = [r for r in team['last'] if venue is None or r[3]==venue][-n:]
        return [sum(row[j] for row in selected)/(len(selected)+4) for j in range(3)]
    elo = [(v-w)/100 for v,w in zip(h['elo'],a['elo'])]
    att = h['attack']-a['attack']
    defence = h['defence']-a['defence']
    x = {'slow':elo[0], 'fast':elo[1], 'margin':elo[2], 'goal':att+defence,
         'balance':att-defence,'open':h['attack']+a['attack']-h['defence']-a['defence'],
         'strength':abs(elo[2]),'squared':elo[2]**2,
         'new':h['promoted']-a['promoted'], 'both':h['promoted']+a['promoted']}
    for size in (5,10,20,'venue'):
        fh,fa = ((form(h,10,1),form(a,10,0)) if size=='venue' else (form(h,size),form(a,size)))
        for key,v,w in zip(('gd','pt','gf'),fh,fa):
            x[key+str(size)] = v-w
    def rest(t):
        return min(10,(day-t['last'][-1][-1])) if t['last'] else 10
    x['rest'] = (rest(h)-rest(a))/7
    for lg in (39,61,78,135,140):
        x['league'+str(lg)] = float(lg==league)
    return x


def update(h,a,day,hg,ag):
    actual = 1 if hg>ag else 0 if hg<ag else .5
    for i,k in enumerate((13,37,23)):
        expected = 1/(1+10**((a['elo'][i]-h['elo'][i]-53)/400))
        change = k*(actual-expected)
        if i==2:
            change *= (1+.42*math.log(max(1,abs(hg-ag))))
        h['elo'][i] += change
        a['elo'][i] -= change
    for side,t,other,gf,ga,pt in ((1,h,a,hg,ag,actual),(0,a,h,ag,hg,1-actual)):
        error = min(gf,5)-(1.56 if side else 1.25)-t['attack']+other['defence']
        t['attack'] += .058*error
        other['defence'] -= .058*error
        t['last'] = (t['last']+[[gf-ga,pt-.5,gf-1.4,side,day]])[-40:]


def replay(state, league, games, promoted=True):
    """Games are (ISO local day, home, away, home goals, away goals, ID).
    Each match is forecast before revealing any of the day's results.
    """
    for day,group in groupby(sorted(games,key=lambda g:g[0]),key=lambda g:g[0]):
        daynum = date.fromisoformat(day).toordinal()
        pending = []
        for g in group:
            _,home,away,hg,ag,idx = g
            h = state.setdefault(club(home),new_team(promoted))
            a = state.setdefault(club(away),new_team(promoted))
            if h is a:
                raise ValueError('Two teams matched the same alias')
            yield g, features(h,a,daynum,league)
            if hg is not None and ag is not None:
                pending.append((h,a,daynum,hg,ag))
        for args in pending:
            update(*args)


def probabilities(model, x):
    logits = [bias+sum(x[k]*w for k,w in zip(model['features'],row))
              for row,bias in zip(model['weights'],model['bias'])]
    probs = [math.exp(v-max(logits)) for v in logits]
    return [v/sum(probs) for v in probs]
