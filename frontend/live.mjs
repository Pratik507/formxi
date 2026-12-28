import {normalize,dayAt,zones} from './logic.mjs'
import aliases from './names.json' with {type:'json'}

export const base='https://sportscore.com'
export const competitions={39:'english-premier-league',140:'spanish-la-liga',78:'bundesliga',135:'italian-serie-a',61:'french-ligue-1',2:'uefa-champions-league',3:'uefa-europa-league'}
export const priority=[39,140,78,135,61,2,3]
const toLeague=new Map(priority.map(k=>[competitions[k],k]))
export const liveURL=base+'/api/v1/football/live/'
export const isId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{4,64}$/.test(id)
export const detailURL=id=>isId(id)?base+'/api/v1/match/?sport=football&id='+id:null
export const fixturesURL=(key,day)=>priority.includes(key)&&/^\d{4}-\d\d-\d\d$/.test(day)?base+'/api/v1/fixtures/?sport=football&date='+day+'&competition='+competitions[key]:null
const text=v=>typeof v==='string'?v.trim().slice(0,130):''
const number=v=>Number.isInteger(v)&&v>=0&&v<1000?v:/^\d{1,3}$/.test(text(v))?Number(v):null
const arr=a=>Array.isArray(a)?a.filter(x=>x&&typeof x==='object'):[]
const safeLogo=v=>/^https:\/\/img\.thesports\.com\/football\/(team|competition)\/[a-zA-Z0-9_.-]+$/.test(text(v))?v:null
function parseGame(m){
 if(!m||!text(m.home)||!text(m.away)||!text(m.competition)||!Number.isFinite(Date.parse(m.time)))return null
 const path=text(m.url).match(/^\/football\/match\/[^/?#]+\/([\w-]+)\/?$/)
 const id=m.id==null?path?.[1]:String(m.id)
 if(!isId(id)||path&&id!==path[1])return null
 const lg=toLeague.get(m.competition_slug)
 const status=text(m.status)
 const live=status==='live',finished=status==='finished'
 const score=['home','away'].map(s=>number(m[s+'_score']))
 const haveScore=score.every(x=>x!=null)&&(live||finished)
 return {id,lg,rank:lg?priority.indexOf(lg):m.competition_popular?8:9,home:text(m.home),away:text(m.away),status,live,finished,
  competition:text(m.competition),country:text(m.country),start:Date.parse(m.time),statusText:text(m.status_text),
  minute: text(m.live_minute)||String(number(m.live_minute)??''),score:haveScore?score:null,
  logos:[safeLogo(m.home_logo),safeLogo(m.away_logo)],leagueLogo:safeLogo(m.competition_logo)}
}
export function parseList(data,liveOnly=false,now=Date.now()){
 if(data?.sport!=='football'||!Array.isArray(data.matches))throw Error('Scores are unavailable')
 const rows=new Map()
 const valid=data.matches.map(parseGame).filter(Boolean)
 if(data.matches.length&&!valid.length)throw Error('Missing match identifiers')
 for(const m of valid){
  if(liveOnly&&!m.live)continue
  // Do not infer a live game from the clock or retain implausibly old in-play rows.
  if(m.live&&(m.start>now+2*60e3||now-m.start>6*3600e3))continue
  rows.set(m.id,m)
 }
 return [...rows.values()].sort((a,b)=>a.rank-b.rank||a.competition.localeCompare(b.competition)||a.start-b.start||a.home.localeCompare(b.home))
}
function people(list){
 const unique=new Map()
 for(const p of arr(list)){
  const name=text(p.name),num=number(p.number),pos=text(p.position)
  if(name)unique.set([num,name].join('|'),{name,num,pos,cap:p.captain===true})
 }
 return [...unique.values()]
}
const positions={G:0,GK:0,D:1,M:2,F:3}
function sideRoster(l,side){
 const xi=people(l[side+'_xi']).sort((a,b)=>(positions[a.pos]??4)-(positions[b.pos]??4))
 const starters=new Set(xi.map(p=>[p.name,p.num].join('|')))
 const subs=people(l[side+'_subs']).filter(p=>!starters.has([p.name,p.num].join('|')))
 return {xi,subs,formation:text(l[side+'_formation']),coach:text(l[side+'_coach']),confirmed:l.confirmed===true&&xi.length===11}
}
export function parseDetail(data,id){
 const raw=data?.match,game=parseGame(raw)
 if(data?.sport!=='football'||!game||game.id!==id)throw Error('Details unavailable for this match')
 const lineups=raw.lineups||{}
 const incidents=arr(raw.incidents).map(e=>{
  const type=text(e.type)
  const goal=e.is_goal===true || (e.is_goal==null&&/^(?:goal|own goal|penalty goal|goal \(penalty\))$/i.test(type))
  const sub=e.is_sub===true||type==='Substitution'
  const time=number(e.time)??text(e.time)
  return {goal,sub,type,who:text(e.player),on:text(e.player_in),off:text(e.player_out),side:['home','away'].includes(e.side)?e.side:null,time,
   at:[number(e.home_score),number(e.away_score)]}
 }).filter(e=>e.type||e.goal||e.sub)
 const stats=arr(raw.stats).filter(s=>text(s.label)&&number(s.home)!=null&&number(s.away)!=null).map(s=>({label:text(s.label),h:number(s.home),a:number(s.away),unit:s.suffix==='%'?'%':''}))
 return {...game,rosters:['home','away'].map(s=>sideRoster(lineups,s)),incidents,stats,round:text(raw.round),venue:text(raw.venue),referee:text(raw.referee),updated:Date.parse(data.updated)}
}
// The incident feed and the scoreboard may arrive in either order, especially after VAR.
export function scorerList(m,details){
 if(!m?.score)return {goals:[],pending:false}
 const [home,away]=m.score
 const events=(details?.incidents||[]).filter(e=>e.goal)
 const goals=events.filter(e=>e.side==='home'||e.side==='away')
 const h=goals.filter(e=>e.side==='home').length
 const conflict=h>home||goals.length-h>away||events.length>home+away
 return {goals:conflict?[]:goals,pending:conflict||goals.length!==home+away}
}
export function linkedFixture(m,games){
 if(!m||!Object.hasOwn(zones,m.lg))return
 const names=aliases[m.lg],h=names[normalize(m.home)],a=names[normalize(m.away)]
 if(!h||!a)return
 const day=dayAt(m.start,zones[m.lg])
 const hits=games.filter(g=>g.league===m.lg&&g.home===h&&g.away===a&&g.date===day&&(!g.start||Math.abs(g.start-m.start)<=15*60e3))
 return hits.length===1?hits[0]:undefined
}
export function minuteLabel(v){
 if(v==null||v==='')return ''
 return /^\d+(?:\+\d*)?$/.test(String(v))?v+'′':v
}
export const scoreText=m=>m?.score?m.score.join(' – '):'–'
export function liveLabel(m){
 if(m.finished)return 'FT'
 if(!m.live)return m.statusText||'Scheduled'
 return minuteLabel(m.minute)||m.statusText||'Live'
}
const memo=new Map()
export async function fetchFeed(url,request=fetch,now=Date.now()){
 const prev=memo.get(url)
 if(prev?.task)return prev.task
 if(prev?.stamp && now>=prev.stamp && now-prev.stamp<30000)return prev
 const ctrl=new AbortController(),stop=setTimeout(()=>ctrl.abort(),12000)
 const task=(async()=>{
  const res=await request(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
  if(!res.ok)throw Error('Feed unavailable')
  const payload=await res.json()
  const entry={payload,stamp:now}
  if(memo.size>=48)memo.delete(memo.keys().next().value)
  memo.set(url,entry)
  return entry
 })()
 memo.set(url,{task})
 try{return await task}catch(e){memo.delete(url);throw e}finally{clearTimeout(stop)}
}
