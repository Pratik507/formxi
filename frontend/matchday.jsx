'use client'
import {refresh,fromCache} from './results.mjs'
import {useState,useEffect,useRef,useMemo} from 'react'
import {BarChart3,Bookmark,CalendarDays,ChartNoAxesCombined,Check,ChevronLeft,ChevronRight,Clock3,Globe2,Info,LayoutGrid,Radio,Search,ShieldHalf,UsersRound,X,ChartPie,Activity,Target,History,CalendarCheck2,ArrowLeftRight} from 'lucide-react'
import {leagues,leagueIds,normalize,state,pick,actual,summary,dayAt} from './logic.mjs'
import {Flag,Kit} from './kit'
import {Mark,Form,Select,pct,fmt,label,time} from './shared'
import book from './book.json'
import {useForecast} from './useForecast'
import development from './development.json'
import Squad from './squad'
import ModelLab from './ModelLab'
import LiveScores,{ScoresBar,useLive,openScores,liveRoute} from './LiveScores'
import {linkedFixture,scoreText,liveLabel} from './live.mjs'
import rates from './rates_summary.json'
const {games,clubs}=book
const areas=[['Match centre',LayoutGrid],['Team form',ShieldHalf],['Squad lab',UsersRound],['Model stats',ChartNoAxesCombined],['Saved',Bookmark],['Live scores',Radio]]
const zones=[['Asia/Kolkata','IST'],['UTC','UTC'],['Europe/London','London'],['Europe/Paris','Paris'],['America/New_York','New York']]

const open='https://github.com/openfootball/football.json'
const ids=new Set(games.map(g=>g.id))
function useSaves(){
 const key='formxi.saves'
 const local=()=>{try{const s=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(s)?[...new Set(s.filter(x=>ids.has(x)))]:[]}catch{return []}}
 const [saved,set]=useState(local),[notice,warn]=useState('')
 useEffect(()=>{
  const sync=e=>{if(e.key===key||e.key===null)set(local())}
  addEventListener('storage',sync)
  return ()=>removeEventListener('storage',sync)
 },[])
 function toggle(id){
  if(!ids.has(id))return
  const add=!saved.includes(id)
  const next=add?[...saved,id]:saved.filter(x=>x!==id)
  try{localStorage.setItem(key,JSON.stringify(next));set(next);warn(add?'Saved to this browser':'Removed from saved matches')}
  catch{warn('Enable browser storage to save matches.')}
 }
 useEffect(()=>{const t=setTimeout(()=>warn(''),3400);return()=>clearTimeout(t)},[notice])
 return {ids:saved,pending:[],notice,toggle}
}
const matchRoute=()=>location.hash.startsWith('#match/')?location.hash.slice(7):''
export default function Matchday(){
 const [open,setOpen]=useState(matchRoute),listY=useRef(0),fromList=useRef(false)
 const store=useSaves()
 const [page,show]=useState(()=>liveRoute()?5:0),[lg,league]=useState(0),[term,search]=useState(''),[zone,timezone]=useState(zones[0][0]),[tab,change]=useState('Upcoming'),[active,choose]=useState(''),[limit,more]=useState(12)
 const [now,tick]=useState(()=>Date.now()),[results,scores]=useState(()=>fromCache(null,Date.now())),[status,report]=useState(''),[compare,teams]=useState(['Coventry City','Chelsea'])
 const top=useRef(null)
 const live=useLive([0,4,5].includes(page))
 const inPlay=useMemo(()=>{
  const map=new Map()
  if(!live.error)for(const m of live.data||[]){
   const f=linkedFixture(m,games)
   if(f&&!results[f.id])map.set(f.id,m)
  }
  return map
 },[live.data,live.error,results])
 useEffect(()=>{
  function route(){
   const id=matchRoute()
   setOpen(id);show(old=>liveRoute()?5:old===5?0:old)
   // Coming back from a match returns to the same place in the list.
   requestAnimationFrame(()=>window.scrollTo(0,id||liveRoute()?0:listY.current))
  }
  window.addEventListener('hashchange',route)
  return()=>window.removeEventListener('hashchange',route)
 },[])
 const clock=zones.find(x=>x[0]===zone)[1]
 useEffect(()=>{
  const savedZone=localStorageSafe()
  function localStorageSafe(){try{return localStorage.getItem('formxi.zone')}catch{return null}}
  if(zones.some(x=>x[0]===savedZone))timezone(savedZone)
  let alive=true
  const update=async()=>{try{
   const d=await refresh()
   if(!alive)return
   tick(Date.now());scores(d.results)
   report(d.feeds.some(x=>x.note)?'Some leagues are awaiting a results update.':'')
  }catch{if(alive)report('Results refresh unavailable. Showing the last saved scores.')}}
  tick(Date.now());update()
  const timer=setInterval(()=>tick(Date.now()),30000)
  const poll=setInterval(()=>{if(!document.hidden)update()},600000)
  return ()=>{alive=false;clearInterval(timer);clearInterval(poll)}
 },[])
 const groups=useMemo(()=>{
  const pool=games.filter(g=>(page!==4||store.ids.includes(g.id))&&(!lg||lg===g.league)&&normalize(g.home+' '+g.away+' '+leagues[g.league]).includes(normalize(term)))
  const day=x=>x.start?dayAt(x.start,zone):x.date
  const sorted=pool.map(x=>[day(x),x]).sort(([dayA,a],[dayB,b])=>dayA.localeCompare(dayB)||(a.start||Infinity)-(b.start||Infinity)).map(([,x])=>x)
  const by={Upcoming:[],'Match window':[],Awaiting:[],Results:[]}
  for(const g of sorted)by[inPlay.has(g.id)&&!results[g.id]?'Match window':state(g,results[g.id],now)].push(g)
  by.Results.reverse()
  return by
 },[store.ids,lg,term,results,now,page,zone,inPlay])
 const [verdict,grade]=useState('All')
 const matched=Object.values(groups).flat()
 const checked=summary(matched,results,'d1')
 const list=tab==='Results'&&verdict!=='All'?groups.Results.filter(v=>(pick(v.d1)===actual(results[v.id]))===(verdict==='Correct')):groups[tab]||[],g=list.find(m=>m.id===active)||list[0]
 function jump(n){
  grade("All")
  setOpen('');listY.current=0
  if(n===5){openScores();show(n);window.scrollTo(0,0);return}
  if(location.hash)history.replaceState(null,'',location.pathname+location.search)
  const pool=n===4?games.filter(x=>store.ids.includes(x.id)):games
  const firstTab=['Upcoming','Match window','Results','Awaiting'].find(k=>pool.some(x=>state(x,results[x.id],now)===k))
  show(n);league(0);search('');change(firstTab||'Upcoming');more(12);choose('');window.scrollTo(0,0)
 }
 function inspect(x){teams([x.home,x.away]);jump(1)}
 function select(x){if(inPlay.has(x.id))return openScores(inPlay.get(x.id).id);listY.current=window.scrollY;fromList.current=true;location.hash='match/'+x.id}
 function back(){
  if(fromList.current)return history.back()
  history.replaceState(null,'',location.pathname+location.search);setOpen('');window.scrollTo(0,0)
 }
 const shown=games.find(x=>String(x.id)===open)
 function filter(id){grade("All");league(id);more(12);choose('')}
 function view(key){grade("All");change(key);more(12);choose('')}
 const totals=summary(games,results,'d1')
 const nav=i=>{const [text,Icon]=areas[i];return <button key={text} aria-label={i===4?text+' '+store.ids.length:text} className={'navitem '+(page===i?'on':'')} aria-current={page===i?'page':undefined} onClick={()=>jump(i)}><Icon size={17}/>{i===5&&<span aria-hidden="true" className="fxdot"/>}<span className="navfull">{text}</span><span className="navshort">{["Matches","Teams","Squads","Stats","Saved","Live"][i]}</span>{i===4&&!!store.ids.length&&<b>{store.ids.length}</b>}</button>}
 const newest=Math.max(...Object.values(results).map(x=>x.observed))
 return <>
  <header><div className="wrap mast"><button className="brand" aria-label="FormXI" onClick={()=>jump(0)}><img src="./favicon.svg" width="36" height="36" alt=""/><span>Form<span className="numerals">XI</span></span></button>
  <nav aria-label="Sections">{[0,5,1,2,3].map(nav)}</nav>
  <div className="account">{nav(4)}
  </div></div></header>
 <main className="wrap">
 {!shown&&<div className="title"><div><h1>{page===4?'Saved matches':areas[page][0]}</h1><span className="season">{page===5?'Scores & team sheets':'2026/27 season'}</span></div>
 {[0,4,5].includes(page)&&<div className="tools">{page!==5&&<label className="search"><Search size={18}/><input value={term} placeholder="Search teams" type="search" aria-label="Search teams" onChange={e=>{search(e.target.value);more(12);choose('')}}/></label>}
 <Select label="Time zone" value={zone} set={v=>{timezone(v);try{localStorage.setItem('formxi.zone',v)}catch{}}} icon={<Globe2 size={16}/>} options={zones}/></div>}</div>}
 {shown&&<>
 <button className="back" onClick={back}><ChevronLeft size={18}/>Back to matches</button>
 <div className="dashboard">
 <div className="hero"><div className="hero-top"><span><Flag id={shown.league}/>{leagues[shown.league]}</span><Mark store={store} game={shown}/></div>
 <div className="versus">{[shown.home,shown.away].map((name,i)=><div key={name} className={'club club'+i}><Kit name={name} size={101}/><h2>{name}</h2></div>)}
 <div className="vs"><span>{label(shown,zone,false)}</span><strong>{inPlay.has(shown.id)?scoreText(inPlay.get(shown.id)):results[shown.id]?results[shown.id].home+' – '+results[shown.id].away:time(shown,zone)}</strong><small>{inPlay.has(shown.id)?'LIVE · '+liveLabel(inPlay.get(shown.id)):results[shown.id]?'FULL TIME':state(shown,results[shown.id],now)==='Match window'?'SCHEDULED WINDOW':shown.start?clock:'LOCAL DATE'}</small></div></div>
 {inPlay.has(shown.id)?<button className="compare" onClick={()=>openScores(inPlay.get(shown.id).id)}><Radio size={16}/>Scorers & lineups</button>:<button className="compare" onClick={()=>inspect(shown)}><ArrowLeftRight size={16}/>Compare teams</button>}</div>
 <Forecast key={shown.id} game={shown} result={results[shown.id]} tab={state(shown,results[shown.id],now)} inspect={inspect}/>
 </div></>}
 {!shown&&(page===0||page===4)&&<>
 {page===4&&<p className="info">Saved matches stay in this browser on this device. Live data by <a className="livecredit" target="_blank" rel="noreferrer nofollow" href="https://sportscore.com/">SportScore</a>.</p>}
 <div className="filters" aria-label="Filter competitions">{[0,...leagueIds].map(id=><button aria-pressed={lg===id} className={lg===id?'active':''} key={id} onClick={()=>filter(id)}>{id?<Flag id={id}/>:<Globe2 size={17}/>}{leagues[id]||'All leagues'}</button>)}</div>
 {!!matched.length&&<div className="track" aria-label="Forecast progress">
 <span><strong>D1</strong> · {checked.n} of {matched.length} scored</span>
 <span className="runbar" aria-hidden="true"><i style={{width:100*checked.correct/matched.length+'%'}}/><i style={{width:100*(checked.n-checked.correct)/matched.length+'%'}}/></span>
 {['Correct','Missed'].map((v,i)=><button key={v} disabled={!(i?checked.n-checked.correct:checked.correct)} onClick={()=>{view('Results');grade(v);window.scrollTo(0,0)}} className={i?'bad':'good'}>{i?checked.n-checked.correct:checked.correct} {v.toLowerCase()}</button>)}
 <button onClick={()=>view('Results')}>Review results <ChevronRight size={15}/></button></div>}
 {page===0&&<ScoresBar feed={live} lg={lg}/>}
 <div className="dashboard single">
 <section className="panel schedule">
 <div className="tabs">{Object.keys(groups).filter(k=>k!=='Awaiting'||groups[k].length||k===tab).map(k=>{
 const Icon=({'Upcoming':CalendarDays,'Match window':Radio,'Results':History,'Awaiting':Clock3})[k];return <button aria-pressed={k===tab} key={k} onClick={()=>view(k)}><Icon size={17}/>{k}<i>{groups[k].length}</i></button>})}</div>
 {tab==='Results'&&!!groups.Results.length&&<div className="gradeRow">{['All','Correct','Missed'].map(v=><button aria-pressed={verdict===v} key={v} onClick={()=>{grade(v);choose('');more(12)}}>{v}</button>)}</div>}
 {tab==='Match window'&&<p className="hint">This includes scheduled windows. Only matches marked live have a confirmed in-play feed. Select one for scorers and lineups.</p>}
 {tab==='Awaiting'&&<p className="hint">Scheduled date or match window passed. Waiting for a full-time result.</p>}
 {!g&&<div className="empty"><CalendarCheck2 size={33}/><h2>{page===4&&!store.ids.length?'No saved matches yet':term?'No matching fixtures':tab==='Match window'?'No matches in the current window':'No '+(tab==='Results'?'results':'fixtures')+' for this view'}</h2>
 <p>{page===4&&!store.ids.length?'Use the bookmark next to any match to save it here.':'The forecast register covers 26 December 2026 to 31 January 2027.'}</p>
 <button className="bright" onClick={()=>{jump(0);if(!groups.Upcoming.length&&!lg&&!term&&page===0&&totals.n===games.length)view('Results')}}>Browse matches</button></div>}
 {list.slice(0,limit).map((x,i)=>{
 const day=label(x,zone),running=inPlay.get(x.id),r=results[x.id],correct=r&&actual(r)===pick(x.d1)
 return <div key={x.id}>
 {(!i||day!==label(list[i-1],zone))&&<div className="day"><b>{day}</b><span>{r?'D1 result':'D1 pick'}</span></div>}
 <div className="row">
 <button className="game" onClick={()=>select(x)}><span className="kick"><Flag id={x.league}/>{running?liveLabel(running):r?'FT':x.start?time(x,zone):'TBC'}</span>
 <span className="duo"><span>{x.home}<Kit name={x.home}/></span><em>{running?scoreText(running):r?r.home+' – '+r.away:'vs'}</em><span><Kit name={x.away}/>{x.away}</span></span>
 <span className={'outcome '+(r?correct?'good':'bad':'')}>{running?<span className="fxminute">LIVE</span>:r?(correct?'Correct':'Missed'):['Home','Draw','Away'][pick(x.d1)]+' '+Math.round(Math.max(...x.d1)*100)+'%'}</span></button>
 <Mark game={x} store={store}/></div></div>})}
 {limit<list.length&&<button className="more" onClick={()=>more(limit+12)}>Show more matches · {list.length-limit} remaining</button>}
 </section>
 </div></>}
 {page===5&&<LiveScores feed={live} zone={zone} now={now} initialId={location.hash.split('/')[1]}/>}
 {page===1&&<Teams compare={compare} teams={teams}/>}
 {page===2&&<Squad/>}
 {page===3&&<Stats results={results} history={l=>{jump(0);filter(l);view('Results')}}/>}
 </main>
 <footer className="wrap"><div><p><Info size={15}/> Beta · Forecasts locked 25 Dec 2026 · Times may change</p><p>Latest recorded result {fmt(newest,'UTC',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} UTC · {totals.n} of {games.length} scored</p>
 {status&&<p>{status}</p>}</div><div><button onClick={()=>jump(3)}>Method & data</button><a href={open} target="_blank" rel="noreferrer">OpenFootball</a></div></footer>
 {store.notice&&<div className="toast" role="status">{store.notice}</div>}
 </>
}
function Forecast({game,result:r,tab,inspect}){
 const {game:g,source}=useForecast(game)
 const [model,set]=useState('d1'),[market,line]=useState('match'),[n,setN]=useState(2)
 const p=g[model],best=pick(p),cs=['Home','Draw','Away'],names=[g.home,'Draw',g.away],right=r&&best===actual(r)
 const lines=Object.entries({match:'Total goals',home:'Home goals',away:'Away goals',margin:'Winning margin',home_by:'Home winning margin',away_by:'Away winning margin'})
 return <aside>
  <section className="panel prediction"><div className="line"><h2><ChartPie/>Win probability</h2><Select label="Prediction model" value={model} set={set} options={[['d1','D1'],['trial','Ratings'],['v13','V13']]}/></div>
  <div className="prob">{p.map((v,i)=><div key={i}><span><i className={'dot c'+i}/>{cs[i]}</span><b>{pct(v)}</b></div>)}</div>
  <div className="split" aria-label="Home, draw, away">{p.map((v,i)=><i className={'c'+i} key={i} style={{width:v*100+'%'}}/>)}</div>
  <div className="pick"><div><Target size={18}/>Model pick</div><strong>{names[best]}{best===1?'':' win'}</strong></div>
  {r&&<div className={'grade '+(right?'good':'bad')}>{right?<Check size={16}/>:<X size={16}/>}{right?'Correct prediction':'Incorrect prediction'}<a target="_blank" rel="noreferrer" href={r.source}>Result source</a></div>}
  {tab==='Match window'&&<p className="hint">Pre-match forecast, frozen before kickoff.</p>}
  {source && <p className="hint" role="status">{source}</p>}
  </section>
  <section className="panel recent"><div className="line"><h2><Activity/>Recent form</h2><small>Last 10</small></div>
  {[g.home,g.away].map(team=><div key={team} className="trend"><div><Kit name={team} size={21}/>{team}</div><Form v={clubs[team].views[0].form}/></div>)}
  <button className="detail" onClick={()=>inspect(g)}>Full team comparison<ChevronRight size={16}/></button></section>
  <section className="panel goals"><div className="line"><h2><BarChart3/>Goal forecast</h2><small>V13</small></div>
  <div className="xg">{[g.home,g.away].map((t,i)=><div key={t}><small>{t}</small><b>{g.xg[i].toFixed(2)} <em>goals</em></b></div>)}</div>
  <div className="line stat"><span>Both teams to score</span><b>{g.btts.toFixed(1)}%</b></div>
  <div className="line stat"><span>Over 2.5 goals</span><b>{g.lines.match[2].toFixed(1)}%</b></div>
  <details><summary>More predictions</summary>
  <div className="tools"><Select label="Goal market" options={lines} value={market} set={v=>{line(v);setN(v==='match'?2:0)}}/><Select label="Goal threshold" value={n} set={v=>setN(+v)} options={g.lines[market].map((_,i)=>[i,i+.5])}/></div>
  <div className="line stat"><span>Over {n+.5}</span><b>{g.lines[market][n].toFixed(1)}%</b></div>
  <div className="line stat"><span>Under {n+.5}</span><b>{(100-g.lines[market][n]).toFixed(1)}%</b></div>
  <h3>Likely scorelines</h3>{g.top.map(([x,y,v])=><div key={x+'-'+y} className="line stat"><span>{x} – {y}</span><b>{v.toFixed(1)}%</b></div>)}
  <h3>Double chance · {model==='trial'?'Ratings':model.toUpperCase()}</h3>{['Draw or away','Home or away','Home or draw'].map((t,i)=><div key={t} className="line stat"><span>{t}</span><b>{pct(1-p[i])}</b></div>)}</details>
  </section>
  <p className="note">Form and goal estimates use data through 25 Dec 2026. {g.reference?<a target="_blank" rel="noreferrer" href={g.reference}>Match source</a>:'Dates are provisional.'}</p>
 </aside>
}
function Teams({compare,teams}){
 const [venue,split]=useState('0')
 const [a,b]=compare.map(t=>clubs[t].views[+venue])
 const score=(v,k)=>[v.form.length,...['W','D','L'].map(s=>v.form.split(s).length-1),v.gf,v.ga,v.gf-v.ga,v.cs,v.btts][k]
 return <section className="panel content teams"><div className="line"><h2><ArrowLeftRight/>Compare teams</h2><Select label="Venue" value={venue} set={split} options={[['0','All venues'],['1','Home only'],['2','Away only']]}/></div>
 <div className="teamselect">{compare.map((team,i)=><div key={i}><Kit name={team} size={82}/><Select label={'Team '+(i+1)} value={team} set={t=>teams(i?[compare[0],t]:[t,compare[1]])} options={Object.keys(clubs).sort().filter(t=>t!==compare[1-i]).map(t=>[t,t])}/><span>{leagues[clubs[team].league]}</span><Form v={clubs[team].views[+venue].form}/></div>)}</div>
 {['Matches','Wins','Draws','Losses','Goals scored','Goals conceded','Goal difference','Clean sheets','Both scored'].map((s,i)=><div key={s} className="versusrow"><b>{score(a,i)}</b><span>{s}</span><b>{score(b,i)}</b></div>)}
 <p className="note">Latest 10 league matches at the selected venue through 25 December 2026, oldest to newest. Fewer appear where there are fewer recorded games.</p></section>
}
function Stats({results,history}){
 const [league,filter]=useState(0)
 const dev=league?development.league[league]:development.all
 const trialRows=rates.metrics.filter(r=>r.season==='all'&&r.league===(league||'all'))
 const reg=games.filter(g=>!league||g.league===Number(league)),tot=summary(reg,results,'d1')
 const sel=reg.filter(g=>results[g.id]&&Math.max(...g.d1)>=.70),sub=summary(sel,results,'d1')
 return <div className="stats">
 <section className="panel content">
 <div className="line"><h2><ChartNoAxesCombined/>Forecast history</h2><Select label="Scored league" value={league} set={s=>filter(+s)} options={[0,...leagueIds].map(l=>[l,leagues[l]||'All leagues'])}/></div>
 <div className="metrics">{[['D1 accuracy',pct(tot.accuracy)],['Correct',tot.correct],['Incorrect',tot.n-tot.correct],['Pending',reg.length-tot.n]].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
 <p>Interim results for {tot.n} of {reg.length} registered matches. Each model predicted the same fixtures before kickoff.</p>
 {!league&&<div className="progressLeagues">{leagueIds.map(l=>{
  const fixtures=reg.filter(g=>g.league===l),scored=summary(fixtures,results,'d1')
  return <button key={l} onClick={()=>filter(l)}><span><Flag id={l}/>{leagues[l]}</span><small>{scored.n} / {fixtures.length} scored</small><progress value={scored.n} max={fixtures.length} aria-label={leagues[l]+' results'}/></button>
 })}</div>}
 <div className="scroll"><table><thead><tr>{['Model','Correct','Accuracy','Log loss','Brier'].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>
 {['d1','trial','v13'].map((m,i)=>{const s=summary(reg,results,m);return <tr key={m}><td>{['D1','Ratings','V13 baseline'][i]}</td><td>{s.correct} / {s.n}</td><td>{pct(s.accuracy)}</td><td>{s.loss?.toFixed(4)??'—'}</td><td>{s.brier?.toFixed(4)??'—'}</td></tr>})}</tbody></table></div>
 <p>High confidence only (D1 ≥70%) · {sub.correct}/{sub.n} correct · {pct(sub.accuracy)} accuracy · {pct(tot.n?sub.n/tot.n:null)} of scored games.</p>
 <button className="bright" onClick={()=>history(league)}>Review results</button></section>
 <ModelLab league={league}/>
 <details className="panel content"><summary>Earlier experiments · original archive dates</summary><p>These older experiments used completion dates for three resumed matches. See Model comparison above for the corrected evaluation.</p><section className="panel content"><h2><Activity/>Attack and defence test</h2>
 <p>{leagues[league]||'All five leagues'} · 2023/24 and 2024/25 development seasons. Each team’s scoring and defending rates use only earlier match days, with more weight on recent opponents and results.</p>
 <div className="scroll"><table><thead><tr><th>Method</th><th>Correct</th><th>Accuracy</th><th>Log loss</th><th>Brier</th></tr></thead><tbody>
 {trialRows.map(r=><tr key={r.method}><td>{r.method==='D1'?'Daily D1':'D1 + scoring rates'}</td><td>{r.correct} / {r.n}</td><td>{r.accuracy.toFixed(3)}%</td><td>{r.log_loss.toFixed(5)}</td><td>{r.brier.toFixed(5)}</td></tr>)}</tbody></table></div>
 <p>Across all leagues, the trial corrected 10 misses but lost 9 correct picks. The probability scores got slightly worse. D1 remains the default.</p>
 <details><summary>Confidence & coverage</summary><p>The trial reached 278/376 (73.94%) on its ≥70% subset. This covered 10.74% of games. D1 also got 278 right on those same games. Over all 3,502 matches the estimated accuracy difference was +0.029 percentage points, with a 95% block bootstrap interval from −0.118 to +0.159. The 2025/26 holdout and the live register were excluded.</p></details></section>
 <section className="panel content"><h2><Clock3/>How often should ratings update?</h2>
 <p>Development sample · {leagues[league]||'All leagues'} · {dev.n.toLocaleString('en-US')} games. The blend keeps 75% of the daily probabilities and 25% from the start of each 37-day period.</p>
 <div className="scroll"><table><thead><tr><th>Update rule</th><th>Correct</th><th>Accuracy</th><th>Log loss</th><th>Brier</th></tr></thead><tbody>
 {['daily','blend','frozen'].map((method,i)=><tr key={method}><td>{['Daily D1','Blend','Every 37 days'][i]}</td><td>{dev[method].correct}</td><td>{dev[method].accuracy.toFixed(2)}%</td><td>{dev[method].log_loss.toFixed(4)}</td><td>{dev[method].brier.toFixed(4)}</td></tr>)}</tbody></table></div>
 <p>In this sample, blending corrected {dev.gains} daily misses and lost {dev.losses} correct picks. Across all five leagues the blend cost nine correct picks, so it stays out of the forecast register.</p>
 <details><summary>Confidence & uncertainty</summary><p>Across all leagues, the estimated change was −0.26 percentage points. The 95% interval was −0.44 to −0.06 points from 10,000 paired resamples of 37-day periods within each season. The blend’s ≥70% subset covered 362 of 3,502 fixtures (10.34%). Both daily and blended predictions got 267 of those 362 right (73.76%). This is a development comparison only.</p></details></section>
 </details><section className="panel content"><h2><Info/>Method & data</h2>
 <p>The three models’ forecasts for 260 fixtures were locked on 25 December 2026 at 23:04 UTC. This forecast window runs from 26 December through 31 January. D1 tracks changes in team strength. Ratings is a separate challenger. V13 models scorelines and supplies the extra goal estimates. Each model picks its highest-probability outcome. Lower log loss and Brier scores reward better probability estimates.</p>
 <p>Team form uses 744 previous league results. All forecast inputs are frozen for this test. No lineup adjustments are applied. Unmatched scores stay pending. A conflicting score cannot overwrite a saved result in this browser. The 2025/26 holdout is closed.</p>
 <p>While the site is in use, it checks <a target="_blank" href={open} rel="noreferrer">OpenFootball</a> for outstanding full-time results after each local match day, about every 30 minutes per league in this browser. Updates can be delayed. See each fixture for available schedule and result sources. The live board uses SportScore for scores, events and team sheets. Scheduled windows can include games that have yet to start. The live board cannot update the forecast register.</p>
 <p>Guest bookmarks are stored in this browser. Match results are also cached here. Remove them with the same bookmark control. Squad files are processed in memory in your browser.</p></section></div>
}
