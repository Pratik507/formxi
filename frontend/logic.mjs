export const leagues = {39:'Premier League',140:'La Liga',78:'Bundesliga',135:'Serie A',61:'Ligue 1'}
export const codes = {39:'en',140:'es',78:'de',135:'it',61:'fr'}
export const zones = {39:'Europe/London',140:'Europe/Madrid',78:'Europe/Berlin',135:'Europe/Rome',61:'Europe/Paris'}
export const leagueIds = [39,140,78,135,61]
export const normalize = s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
export const pick = p=>p.indexOf(Math.max(...p))
export const actual = r=>r.home>r.away?0:r.home===r.away?1:2
export function dayAt(ms,zone){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(ms)
}
export function state(g,r,now){
 if(r)return 'Results'
 if(!g.start)return g.date<dayAt(now,zones[g.league])?'Awaiting':'Upcoming'
 if(now<g.start)return 'Upcoming'
 return now-g.start<125*60000?'Match window':'Awaiting'
}
export function summary(games,results,model){
 const rows=games.filter(g=>results[g.id])
 let correct=0,loss=0,brier=0
 for(const g of rows){
  const p=g[model],a=actual(results[g.id])
  correct+=Number(pick(p)===a)
  loss-=Math.log(Math.max(1e-15,p[a]))
  brier+=p.reduce((n,x,i)=>n+(x-Number(i===a))**2,0)
 }
 const n=rows.length
 return {correct,n,accuracy:n?correct/n:null,loss:n?loss/n:null,brier:n?brier/n:null}
}
// Match only an unambiguous, completed fixture after the local calendar day ends.
export function reconcile(rows,league,aliases,games,previous,now,source){
 if(!Array.isArray(rows)||!rows.length)throw Error('Missing schedule')
 const today=dayAt(now,zones[league])
 const team=s=>typeof s==='string' && Object.hasOwn(aliases,normalize(s))?aliases[normalize(s)]:null
 const matches=new Map()
 for(const m of rows){
  const a=team(m?.team1),b=team(m?.team2)
  if(!a||!b||a===b)continue
  const k=a+'|'+b
  if(!matches.has(k))matches.set(k,[])
  matches.get(k).push(m)
 }
 let conflicts=0
 const updates=[]
 for(const g of games){
  if(g.league!==league||g.date>=today)continue
  const m=matches.get(g.home+'|'+g.away)
  if(!m)continue
  if(m.length!==1||m[0].date!==g.date){conflicts++;continue}
  const score=m[0].score?.ft
  if(!Array.isArray(score)||score.length!==2||!score.every(n=>Number.isInteger(n)&&n>=0&&n<=99))continue
  if(m[0].status && !['finished','ft','full-time','played'].includes(String(m[0].status).toLowerCase()))continue
  const [home,away]=score
  if(previous[g.id]){
   if(previous[g.id].home!==home||previous[g.id].away!==away)conflicts++
   continue
  }
  updates.push({fixture:g.id,date:g.date,home,away,observed:now,source})
 }
 return {updates,conflicts}
}
