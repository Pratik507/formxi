import {useState,useRef} from 'react'
import {UsersRound,Upload,Download} from 'lucide-react'
import {parse,project,roles,changes} from './players.mjs'
import {Select} from './shared'
import XISave from './XISave'
import {variants} from './xi.mjs'
const keys=['goals','assists','sot']
const labels=['Goals','Assists','Shots on target']
export default function Squad(){
 const [data,load]=useState(null),[error,alert]=useState(''),[side,select]=useState(0),[excluded,omit]=useState([]),[doubt,strict]=useState(false),[venue,choose]=useState(''),[selected,focus]=useState(null)
 const file=useRef(null)
 const [variant,switchModel]=useState('standard'),[serial,restart]=useState(0)
 async function read(f){
  try{
   if(f?.size>500000)throw Error('Choose a CSV under 500 KB.')
   const text=f?await f.text():await (await fetch('./squad-example.csv')).text()
   const next=parse(text)
   switchModel('standard');restart(n=>n+1)
   load({...next,example:!f});select(0);omit([]);strict(false);choose('');focus(null);alert('')
  }catch(err){alert(err.message)}
 }
 const team=data?.teams[side],view=team&&project(team,excluded,doubt,venue,variants[variant])
 const other=team&&project(team,excluded,doubt,venue,variant==='standard'?variants.recent:variants.standard)
 const diff=view?.xi.filter(p=>!other.xi.some(o=>o.id===p.id))
 const impact=view&&changes(team,view,variants[variant])
 const openPlayer=id=>{focus(id);requestAnimationFrame(()=>document.querySelector('.player')?.scrollIntoView({block:'center'}))}
 const player=view?.players.find(p=>p.id===selected)
 return <div className="stats">
 <section className="panel content"><h2><UsersRound/>Starting XI & player analysis</h2>
 <p>Use a team sheet to compare recent appearances and see who could start if a player misses the match. Files stay in your browser. These scenarios are separate from scored predictions.</p>
 <div className="actions"><input hidden type="file" accept=".csv,text/csv" ref={file} onChange={e=>{if(e.target.files[0])read(e.target.files[0]);e.target.value=''}}/>
 <button className="bright" onClick={()=>file.current.click()}><Upload size={16}/>Open squad CSV</button>
 <button className="outline" onClick={()=>read(null)}>Try fictional example</button>
 <a href="./squad-example.csv" download><Download size={16}/>CSV template</a></div>
 {error&&<p role="alert" className="bad">{error}</p>}
 <details><summary>How the projection works</summary><p>Use one match day and a row for each earlier appearance. Give each player a unique ID and use the same availability status for all their rows. Missing stats stay unknown. Only use information available before kickoff.</p><p>Starts and minutes across ten team games determine the lineup, with more weight on recent matches. Injured, suspended and unavailable players sit out. Doubtful players receive a 30% weight reduction. Standard retains 84% of the weight per earlier game. Recent retains 60%, so the latest games matter more. Seven formations are compared. Venue filters apply to individual form within the last ten appearances.</p></details></section>
 {view&&<>
 <section className="panel content"><div className="line"><h2>{data.example?'Fictional example':'Local scenario'} · {data.day}</h2><div className="xi-controls"><Select label="XI model" value={variant} set={switchModel} options={[["standard","Standard XI"],["recent","Recent XI"]]}/><Select label="Squad" options={data.teams.map((t,i)=>[i,t.name])} value={side} set={s=>{select(+s);focus(null)}}/></div></div>
 {view.xi.length===11&&other.xi.length===11&&<p className="note">{11-diff.length} of 11 starters match between projections. {diff.length>0&&'Only in this XI · '+diff.map(p=>p.name).join(', ')}</p>}
 <div className="squads"><div className="field"><strong>Projected XI · {view.shape||'Incomplete'}</strong>
 {view.xi.length?[...roles].reverse().map(role=><div key={role}>{view.xi.filter(p=>p.pos===role).map(p=><button key={p.id} onClick={()=>openPlayer(p.id)}><b>{p.name.split(' ').map(k=>k[0]).join('').slice(0,2)}</b>{p.name.split(' ').pop()}</button>)}</div>):<p>Too few eligible players for a full formation.</p>}</div>
 <div><h3>Availability</h3><label><input type="checkbox" checked={doubt} onChange={e=>strict(e.target.checked)}/> Exclude doubtful players</label>
 {view.players.filter(p=>p.blocked||p.status==='Doubtful'||p.status==='Unknown').map(p=><div className="line stat" key={p.id}>{p.name}<b>{excluded.includes(p.id)?'Excluded':p.status}</b></div>)}
 <p className="note">Known status for {view.players.filter(p=>p.status!=='Unknown').length} of {view.players.length} players. Statuses come from the file. Select a player in the table to see individual games or simulate an absence.</p>
 {excluded.length>0&&<button className="outline" onClick={()=>omit([])}>Reset exclusions</button>}</div></div>
 <div className="shift"><h3>How absences change the XI</h3>
 <p>All players available · {impact.original||'Incomplete'} → Current scenario · {view.shape||'Incomplete'}. This comparison uses the same form data for both lineups.</p>
 {!impact.comparable?<p>Both sides of this comparison need a full XI.</p>:!impact.out.length?<p>The same 11 players start in both scenarios.</p>:
 <div className="shiftgrid">{[['Leave the XI',impact.out],['Join the XI',impact.into]].map(([title,list])=><div key={title}><strong>{title}</strong>
 {list.map(p=><button key={p.id} onClick={()=>openPlayer(p.id)}>{p.name} · {p.pos}<small>{excluded.includes(p.id)?'Excluded':p.status} · {p.minutes} min</small></button>)}</div>)}</div>}
 <p className="note">Minutes cover each player’s last ten appearances at all venues. Changes may reflect a different formation. Unknown availability stays unverified. No effect on match odds is assumed.</p></div>
 {!data.example&&<XISave key={serial} data={data} manual={doubt||excluded.length>0}/>}</section>
 <section className="panel content"><div className="line"><h2>Last 10 appearances</h2><Select label="Player venue" value={venue} set={choose} options={[['','All venues'],['home','Home'],['away','Away']]}/></div>
 <div className="leads">{view.leaders.map((p,i)=>{const v=p?.[keys[i]];return <div key={i}><small>{labels[i]}</small><b>{p?.name||'Insufficient data'}</b>{p&&<span>{v.hits} of {v.n} games</span>}</div>})}</div>
 <p className="note">Leaders among projected starters with at least three recorded games. Ranked by how often they recorded the event, with small samples adjusted toward 50%.</p>
 {player&&<div className="player"><div className="line"><h3>{player.name} · {player.status}</h3><button className="outline" onClick={()=>focus(null)}>Close</button></div>
 <p>{player.history.length} appearances · {player.history.filter(v=>v.start===1).length} starts in {player.history.filter(v=>v.start!=null).length} known selections · {player.history.reduce((n,v)=>n+v.minutes,0)} minutes</p>
 <p className="rates">{keys.map((k,i)=>{const v=player[k];return <span key={k}>{i>0?' · ':''}{labels[i]} per 90 <b>{v.per90?.toFixed(2)??'—'}</b> ({v.observedMinutes} min)</span>})}</p>
 <div className="scroll"><table><thead><tr><th>Date</th><th>Opponent</th><th>Venue</th><th>Role</th><th>Min</th><th>Goals</th><th>Assists</th><th>On target</th></tr></thead>
 <tbody>{player.history.map(r=><tr key={r.day}><td>{r.day}</td><td>{r.opponent||'—'}</td><td>{r.venue||'—'}</td><td>{r.start==null?'—':r.start?'Starter':'Sub'}</td><td>{r.minutes}</td>{keys.map(k=><td key={k}>{r[k]??'—'}</td>)}</tr>)}</tbody></table></div>{!player.history.length&&<p>No appearances in this filter.</p>}</div>}
 <div className="scroll"><table><thead><tr><th>Player</th><th>Role</th><th>Games</th><th>Goals</th><th>Assists</th><th>On target</th><th>Exclude</th></tr></thead><tbody>
 {view.players.map(p=><tr key={p.id}><td><button className="link" onClick={()=>{focus(p.id);requestAnimationFrame(()=>document.querySelector('.player')?.scrollIntoView({block:'center'}))}}>{p.name}</button></td><td>{p.pos}{view.xi.includes(p)?' · XI':''}</td><td>{p.history.length}</td>{keys.map(k=><td key={k}>{p[k].total??'—'}</td>)}<td><input type="checkbox" aria-label={'Exclude '+p.name} disabled={p.blocked&&!excluded.includes(p.id)} checked={p.blocked} onChange={e=>omit(e.target.checked?[...excluded,p.id]:excluded.filter(x=>x!==p.id))}/></td></tr>)}</tbody></table></div>
 </section></>}
 </div>
}
