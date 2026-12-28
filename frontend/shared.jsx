import {ChevronDown,Bookmark} from 'lucide-react'
export function Select({label,value,set,options,icon}){
 return <label className="select">{icon}<select aria-label={label} value={value} onChange={e=>set(e.target.value)}>{options.map(o=><option key={o[0]} value={o[0]}>{o[1]}</option>)}</select><ChevronDown size={15}/></label>
}
export function Mark({game,store}){
 const saved=store.ids.includes(game.id)
 return <button className={'mark '+(saved?'marked':'')} disabled={store.pending.includes(game.id)} aria-label={(saved?'Unsave ':'Save ')+game.home+' vs '+game.away} aria-pressed={saved} onClick={()=>store.toggle(game.id)}><Bookmark size={19} fill={saved?'currentColor':'none'}/></button>
}
export function Form({v}){return <span className="form" aria-label={'Last '+v.length+' games, oldest first'}>{[...v].reverse().map((s,i)=><span key={i} className={s}>{s}</span>)}</span>}
export const pct=x=>x==null?'—':(x*100).toFixed(1)+'%'
export const fmt=(date,zone,opt)=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,...opt}).format(new Date(date))
export const label=(g,zone,long=true)=>fmt(g.start||g.date,g.start?zone:'UTC',{weekday:long?'long':'short',day:'numeric',month:long?'long':'short'})
export const time=(g,zone)=>g.start?fmt(g.start,zone,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):'Time TBC'
