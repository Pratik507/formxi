import {useState,useEffect,useMemo,useRef} from 'react'
import {Radio,RefreshCw,Search,UsersRound,ChartNoAxesCombined,ArrowLeft,ArrowRight,ArrowUpRight,ArrowDownLeft,MapPin,CalendarDays,Clock3,ChevronRight,Shield,Activity,CheckCircle2,Globe2} from 'lucide-react'
import {base,liveURL,detailURL,fixturesURL,parseDetail,parseList,scorerList,fetchFeed,liveLabel,linkedFixture,scoreText,minuteLabel,priority,isId} from './live.mjs'
import {leagues,normalize,dayAt,pick} from './logic.mjs'
import {fmt,Select,pct,time} from './shared'
import book from './book.json'
const competitions={...leagues,2:'Champions League',3:'Europa League'}
const routeId=()=>location.hash.split('/')[1]||''
export const liveRoute=()=>location.hash==='#live'||(location.hash.startsWith('#live/')&&isId(routeId()))
export const openScores=(id='')=>{location.hash=isId(id)?'live/'+id:'live'}
const empty={data:null,stamp:0,error:false}
const listPayload=(body,url)=>parseList(body,url===liveURL)
const detailPayload=(body,url)=>parseDetail(body,new URL(url).searchParams.get('id'))
export function useFeed(url,parse=listPayload,interval=60000){
 const [state,set]=useState(empty),[serial,refresh]=useState(0)
 useEffect(()=>{
  if(!url)return
  let active=true,busy=false,timer
  async function update(){
   if(!active||busy||document.hidden)return
   clearTimeout(timer)
   busy=true
   set(o=>({...o.url===url?o:empty,url,busy:true}))
   try{
    const {payload,stamp}=await fetchFeed(url)
    if(!active)return
    const data=parse(payload,url)
    set({url,data,stamp,busy:false,error:false})
   }catch{
    if(active)set(o=>({...o.url===url?o:empty,url,busy:false,error:true}))
   }finally{
    busy=false
    if(active&&interval)timer=setTimeout(update,interval)
   }
  }
  update()
  document.addEventListener('visibilitychange',update)
  window.addEventListener('online',update)
  return ()=>{active=false;clearTimeout(timer);document.removeEventListener('visibilitychange',update);window.removeEventListener('online',update)}
 },[url,parse,serial,interval])
 const shown=url&&state.url===url?state:empty
 return {...shown,retry:()=>refresh(n=>n+1)}
}
export function useLive(enabled){
 return useFeed(enabled?liveURL:null)
}
function Credit(){return <a className="livecredit" href={base+'/'} target="_blank" rel="noreferrer nofollow">Powered by SportScore</a>}
const dot=<span aria-hidden="true" className="fxdot"/>
function Logo({src,size=25}){
 const [bad,fail]=useState('')
 return src&&src!==bad?<img className="fxlogo" alt="" loading="lazy" width={size} height={size} referrerPolicy="no-referrer" src={src} onError={()=>fail(src)}/>:<Shield size={size} className="fxshield"/>
}
export function ScoresBar({feed,lg}){
 const live=feed.data||[],hero=live.find(m=>!lg||m.lg===lg)
 return <div className="pulseBar">
 <button onClick={()=>openScores()} className="fxpulse"><Radio size={17}/>Live scores{!feed.error&&!!live.length&&<b>{live.length}</b>}</button>
 {hero&&!feed.error?<button className="pulseGame" onClick={()=>openScores(hero.id)}>
 <span className="plclub">{hero.home}<Logo src={hero.logos[0]} size={21}/></span><strong>{scoreText(hero)}</strong><span className="plclub"><Logo src={hero.logos[1]} size={21}/>{hero.away}</span>
 <span className="plmin">{liveLabel(hero)}</span><ChevronRight size={16}/></button>:
 <button className="plnone" onClick={()=>openScores()}>{feed.error?'Feed unavailable · Retry':!feed.data?'Checking matches…':lg?'See all competitions':'View today’s fixtures'} <ArrowRight size={15}/></button>}
 <Credit/></div>
}
function Refresh({feed,zone}){
 const [wait,lock]=useState(false)
 useEffect(()=>{if(wait){const t=setTimeout(()=>lock(false),30000);return()=>clearTimeout(t)}},[wait])
 return <div className="fxfresh"><span role="status">{feed.error?(feed.stamp?'Refresh failed · Last check ':'Couldn’t load scores'):feed.stamp?'Checked ':'Checking scores…'}
 {feed.stamp>0&&fmt(feed.stamp,zone,{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})}</span>
 <button title="Refresh scores" aria-label="Refresh scores" disabled={wait||feed.busy} onClick={()=>{lock(true);feed.retry()}}><RefreshCw size={15} className={feed.busy?'spin':''}/></button></div>
}
function ResultList({items,id,onPick,zone,error}){
 let group=''
 return items.map(m=>{
  const start=group!==m.competition
  group=m.competition
  return <div key={m.id}>{start&&<div className="fxleague"><Logo src={m.leagueLogo} size={19}/>{group}</div>}
  <button className="fxfixture" aria-pressed={id===m.id} onClick={()=>onPick(m.id)}
   aria-label={m.home+' vs '+m.away+', '+(m.score?scoreText(m)+', ':'')+(error?'Last update':liveLabel(m))}>
   <span className={m.live&&!error?'fxminute':''}>{m.status==='upcoming'?time(m,zone):m.live&&error?'Last':liveLabel(m)}</span>
   <span className="fxsides">{[m.home,m.away].map((name,i)=><span key={i}><Logo src={m.logos[i]} size={22}/><span>{name}</span>
   <b className={m.live&&!error?'fxminute':''}>{m.score?.[i]??'–'}</b></span>)}</span><ChevronRight size={15}/></button></div>
 })
}
export default function LiveScores({feed,zone,now,initialId}){
 const [scope,restrict]=useState('0')
 const [mode,change]=useState('live'),[league,select]=useState(39),[only,major]=useState(false),[term,search]=useState('')
 const [date,setDate]=useState(()=>dayAt(Date.now(),'UTC'))
 const [selected,choose]=useState(initialId||''),[limit,show]=useState(35)
 const today=dayAt(now,'UTC')
 const board=useFeed(mode==='date'?fixturesURL(league,date):null,listPayload,date<today?300000:90000)
 const source=mode==='live'?feed:board
 const viewing=useRef(null)
 useEffect(()=>{
  function back(){choose(liveRoute()?routeId():'')}
  window.addEventListener('hashchange',back)
  return()=>window.removeEventListener('hashchange',back)
 },[])
 useEffect(()=>{if(selected)window.scrollTo({top:0,behavior:'instant'})},[selected])
 function reset(){
  choose('');show(35)
  if(location.hash!=='#live')history.replaceState(null,'','#live')
 }
 function changeMode(m){reset();change(m);search('');if(m==='date')setDate(dayAt(Date.now(),'UTC'))}
 function onPick(id){
  if(id===selected){viewing.current?.scrollIntoView({block:'start'});return}
  if(selected)history.replaceState(null,'','#live/'+id)
  else openScores(id)
  choose(id)
 }
 const rows=useMemo(()=>(source.data||[]).filter(m=>(mode!=='live'||(scope!=='0'?m.lg===Number(scope):!only||!!leagues[m.lg]))&&normalize([m.home,m.away,m.competition,m.country].join(' ')).includes(normalize(term))),[source.data,term,only,mode,scope])
 const focus=selected||rows[0]?.id
 const item=rows.find(m=>m.id===focus)
 return <>
 <div className={'fxlayout '+(selected?'fxopen':'')+(!focus?' fxempty':'')}>
 <section className="panel fxboard">
 <div className="tabs"><button aria-pressed={mode==='live'} onClick={()=>changeMode('live')}><Radio size={18}/>In play {feed.data&&!feed.error&&<i>{feed.data.length}</i>}</button><button aria-pressed={mode==='date'} onClick={()=>changeMode('date')}><CalendarDays size={17}/>By date</button></div>
 <div className="fxcontrols">
 {mode==='live'?<div className="fxswitch">{[false,true].map(t=><button key={String(t)} aria-pressed={scope==="0"&&only===t} onClick={()=>{restrict("0");major(t);reset()}}>{!t?<><Globe2 size={15}/>Worldwide</>:'Top 5 leagues'}</button>)}</div>:
 <div className="fxdate"><Select label="Live competition" value={league} set={l=>{select(Number(l));reset()}} options={priority.map(l=>[l,competitions[l]])}/><input aria-label="Fixture date in UTC" type="date" value={date} onChange={e=>{if(e.target.value){setDate(e.target.value);reset()}}}/></div>}
 {mode==='live'&&<Select label="In-play competition" value={scope} set={v=>{restrict(v);reset()}} options={[[0,only?'All top five':'All competitions'],...priority.map(k=>[k,competitions[k]])]}/>}
 {mode==='date'&&<div className="fxdateshort">{[-1,0,1].map((offset,i)=>{const day=dayAt(Date.parse(today)+offset*86400000,'UTC');return <button key={day} aria-pressed={day===date} onClick={()=>{setDate(day);reset()}}>{['Yesterday','Today','Tomorrow'][i]}</button>})}<small>UTC dates</small></div>}
 <label className="search"><Search size={16}/><input type="search" value={term} onChange={e=>{search(e.target.value);reset()}} placeholder="Search teams or competitions" aria-label="Search live matches"/></label>
 <div className="line"><Credit/><Refresh feed={source} zone={zone}/></div></div>
 {source.error&&<p className="fxnotice">Scores unavailable right now. {source.data?'Showing the last response. ':''}Retry or <a href={base+'/'} target="_blank" rel="noreferrer">view the source</a>.</p>}
 {!rows.length?<div className="empty"><Radio size={32}/><h2>{source.error?'Waiting for the feed':!source.data?'Loading matches…':term?'No results for this search':mode==='date'?'No fixtures listed':scope!=='0'?'No matches in play · '+competitions[scope]:only?'No top-five matches in play':'No live matches listed'}</h2>
 {source.error?<button className="bright" onClick={source.retry}>Retry</button>:term?<button className="bright" onClick={()=>search('')}>Clear search</button>:mode==='live'&&<button className="bright" onClick={()=>{if(only||scope!=='0'){major(false);restrict('0')}else changeMode('date')}}>{only||scope!=='0'?'See worldwide matches':'Browse today’s games'}</button>}</div>:
 <div className="fxlist"><ResultList items={rows.slice(0,limit)} id={focus} onPick={onPick} zone={zone} error={source.error}/>
 {rows.length>limit&&<button className="more" onClick={()=>show(n=>n+35)}>Show more matches · {rows.length-limit} remaining</button>}</div>}
 </section>
 {focus&&<div className="fxdetails" ref={viewing}>
 <button className="fxback" onClick={()=>{reset();window.scrollTo(0,0)}}><ArrowLeft size={16}/>All matches</button>
 <MatchDetail key={focus} id={focus} item={item} zone={zone} listStamp={source.stamp} listError={source.error}/>
 </div>}
 </div>
 <p className="fxfoot">Live scores refresh about once a minute while this page is open. Coverage and match clocks can vary by competition. In-play scores never change a saved pre-match pick.</p></>
}
function MatchDetail({id,item,zone,listStamp,listError}){
 const detail=useFeed(detailURL(id),detailPayload,45000)
 const [pane,view]=useState('Lineups')
 const d=detail.data
 // A newly selected match must never inherit the previous match's players or goals.
 const consistent=d&&(!item||(d.id===item.id&&d.home===item.home&&d.away===item.away))
 const full=consistent?d:null
 const match=full?.finished?full:item?.finished?item:full&&(!item||detail.stamp>=listStamp||listError)?full:item
 if(!match)return <div className="panel empty"><Credit/><h2>{detail.error?'Match details unavailable':'Opening match…'}</h2>{detail.error&&<button className="bright" onClick={detail.retry}>Try again</button>}</div>
 const m=match
 const {goals,pending}=scorerList(m,full)
 const reg=linkedFixture(m,book.games)
 const stale=detail.error&&(!item||listError||!item.live)&&!m.finished
 return <article className="panel fxmatch">
 <div className="fxstage">
 <div className="fxstagehead"><span><Logo src={m.leagueLogo} size={21}/>{m.competition}</span><span>{fmt(m.start,zone,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</span></div>
 <div className="fxscore">{[m.home,m.away].map((n,i)=><div key={i}><Logo size={67} src={m.logos[i]}/><h2>{n}</h2></div>)}
 <div className="fxcentre"><span className={m.live&&!stale?'fxminute':''}>{stale?'Last update':m.live?<>{dot}{liveLabel(m)}</>:liveLabel(m)}</span>
 <strong>{m.score?scoreText(m):m.status==='upcoming'?time(m,zone):'–'}</strong>
 {m.live&&m.statusText&&!stale&&m.statusText!==m.minute&&<small>{m.statusText}</small>}</div></div>
 {!!goals.length&&<div className="fxgoals">{goals.map((e,i)=><div key={i}><span>{e.side==='home'?<Goal e={e}/>:null}</span><Ball/><span>{e.side==='away'?<Goal e={e}/>:null}</span></div>)}</div>}
 {pending&&<p className="fxpending">{full?'Some scorer details are pending.':'Waiting for scorer details.'}</p>}
 {full?.venue&&<small className="fxvenue"><MapPin size={13}/>{full.venue}</small>}
 </div>
 <div className="fxsource"><Credit/><Refresh feed={detail} zone={zone}/></div>
 {reg&&<div className="fxfrozen"><span><Clock3 size={14}/>Pre-match D1</span><span>{[m.home,'Draw',m.away][pick(reg.d1)]}{pick(reg.d1)!==1?' win':''} · {pct(Math.max(...reg.d1))}</span></div>}
 <div className="tabs">{[['Lineups',UsersRound],['Timeline',Activity],['Stats',ChartNoAxesCombined]].map(([t,Icon])=><button key={t} aria-pressed={pane===t} onClick={()=>view(t)}><Icon size={16}/>{t}</button>)}</div>
 {(detail.error||d&&!consistent)&&<p className="fxnotice">{full?'Details could not refresh. Showing the previous update.':'Match details are unavailable. The scoreboard updates separately.'} <button onClick={detail.retry}>Retry</button></p>}
 {!full?!detail.error&&!d&&<p className="hint">Loading player and match details…</p>:pane==='Lineups'?<Lineups m={full}/>:pane==='Timeline'?<Timeline m={full}/>:<MatchStats m={full}/>}
 </article>
}
function Ball(){return <svg aria-label="Goal" width="15" height="15" viewBox="0 0 24 24" fill="var(--lime)"><circle cx="12" cy="12" r="11"/><path d="M12 7l5 4-2 5H9l-2-5zM12 1v6M1 8l6 3m10 0 6-3M6 21l3-5m9 5-3-5" fill="#10231e" stroke="#10231e" strokeWidth="1.5"/></svg>}
function Goal({e}){return <>{e.who||'Scorer pending'}{/own/i.test(e.type)?' (OG)':/pen/i.test(e.type)?' (P)':''} <b>{minuteLabel(e.time)}</b></>}
function TeamNames({m}){return <div className="fxpair">{m.rosters.map((r,i)=><div key={i} className="fxteamhead"><Logo src={m.logos[i]} size={24}/><strong>{i?m.away:m.home}</strong>{r.formation&&<span>{r.formation}</span>}</div>)}</div>}
function Lineups({m}){
 const top=useRef(null),bench=useRef(null)
 const jump=ref=>{ref.current?.focus({preventScroll:true});ref.current?.scrollIntoView({block:'start'})}
 const ok=m.rosters.every(r=>r.confirmed),any=m.rosters.some(r=>r.xi.length>0||r.subs.length>0)
 if(!any)return <div className="fxblank"><UsersRound size={29}/><h3>{m.status==='upcoming'?'Waiting for team sheets':'No team sheets supplied'}</h3><p>Starting XIs and benches will appear here if the competition provides them.</p></div>
 return <div className="fxteams" tabIndex={-1} ref={top}>
 <div className="fxconfirm">{ok&&<CheckCircle2 size={15}/>}{ok?'Confirmed starting XIs':'Partial or unconfirmed team sheets'}</div>
 <TeamNames m={m}/>
 {['xi','subs'].map(key=><div key={key} ref={key==='subs'?bench:null} tabIndex={key==='subs'?-1:undefined} className="fxsquad">
 <div className="fxdivider"><strong>{key==='xi'?'Starting XI':'Bench'}</strong>
 {key==='xi'?<button onClick={()=>jump(bench)}>View bench ↓</button>:<button onClick={()=>jump(top)}>Starting XI ↑</button>}</div>
 {key==='subs'&&<div className="fxbenchclubs"><TeamNames m={m}/></div>}
 <div className="fxpair">{m.rosters.map((r,i)=>{
  const events=m.incidents.filter(e=>e.side===(i?'away':'home'))
  return <div key={i}>{r[key].length?r[key].map((p,j)=><Player key={j} p={p} events={events}/>):<p className="hint">Unavailable</p>}</div>
 })}</div></div>)}
 {m.rosters.some(r=>r.coach)&&<><div className="fxdivider">Coaches</div><div className="fxpair">{m.rosters.map((r,i)=><p className="hint" key={i}>{r.coach||'—'}</p>)}</div></>}
 <div className="fxlegend"><span><ArrowUpRight size={15}/>Came on</span><span><ArrowDownLeft size={15}/>Went off</span><span>C · Captain</span></div>
 </div>
}
function Player({p,events}){
 const same=s=>!!s&&s.toLowerCase()===p.name.toLowerCase()
 const related=events.filter(e=>same(e.who)||same(e.on)||same(e.off))
 return <div className="fxplayer"><span className={'fxnum '+(p.pos==='G'?'keeper':'')}>{p.num||'–'}</span>
 <div><b>{p.name}{p.cap&&<em>C</em>}</b><div className="fxsubline"><small>{{G:'GK',D:'DEF',M:'MID',F:'FWD'}[p.pos]||p.pos}</small>
 {related.map((e,k)=>e.sub?<span className={same(e.on)?'fxon':'fxoff'} key={k} title={same(e.on)?'Came on':'Went off'}>{same(e.on)?<ArrowUpRight size={14}/>:<ArrowDownLeft size={14}/>}{minuteLabel(e.time)}</span>:e.goal?<Ball key={k}/>:e.type.toLowerCase().includes('card')?<i key={k} title={e.type} className={'fxcard '+(/red/i.test(e.type)?'red':'')}/>:null)}
 </div></div></div>
}
function Timeline({m}){
 return !m.incidents.length?<p className="hint">No match events reported yet.</p>:<div className="fxtimeline">{m.incidents.map((e,i)=>
 <div key={i}><strong>{minuteLabel(e.time)||'–'}</strong><div>{e.goal?<Ball/>:e.sub?<ArrowUpRight className="fxon" size={18}/>:/card/i.test(e.type)?<i className={'fxcard '+(/red/i.test(e.type)?'red':'')}/>:<Activity size={15}/>}</div>
 <div><small>{e.type}{e.side?' · '+m[e.side]:''}</small><b>{e.sub?(e.on||'Substitute')+' on':e.who||'Player pending'}</b>{e.sub&&e.off&&<small>{e.off} off</small>}</div>
 {e.goal&&e.at.every(x=>x!=null)&&<b>{e.at.join(' – ')}</b>}</div>)}</div>
}
function MatchStats({m}){
 return <div className="fxstats"><div className="line"><b>{m.home}</b><b>{m.away}</b></div>
 {m.stats.length?m.stats.map((s,i)=><div key={i}><div className="line"><b>{s.h}{s.unit}</b><span>{s.label}</span><b>{s.a}{s.unit}</b></div><div className="fxmeter"><i style={{width:100*s.h/(s.h+s.a||1)+'%'}}/><i style={{width:100*s.a/(s.h+s.a||1)+'%'}}/></div></div>):<p className="hint">Match statistics are unavailable.</p>}
 {m.referee&&<small>Referee · {m.referee}</small>}</div>
}
