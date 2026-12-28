export const roles=['GK','DEF','MID','FWD']
const shapes=[[1,4,3,3],[1,4,4,2],[1,4,5,1],[1,3,4,3],[1,3,5,2],[1,5,3,2],[1,5,4,1]]
const fields=['goals','assists','sot']
function csv(text){
 if(text.length>500000)throw Error('Choose a CSV under 500 KB.')
 const rows=[]
 let quoted=false,row=[],value=''
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n'
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){i++;value+='"'}
   else quoted=!quoted
  }else if(!quoted&&(c===','||c==='\n')){
   row.push(value.trim());value=''
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else value+=c
 }
 if(quoted)throw Error('An entry has an unclosed quote.')
 return rows
}
const isDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
export function parse(text){
 const [keys,...rows]=csv(text)
 if(!keys||new Set(keys).size!==keys.length||!'match_day side team player_id player position played_on minutes started goals assists sot status'.split(' ').every(k=>keys.includes(k)))throw Error('Use the column names in the example CSV.')
 const teams=[{players:[]},{players:[]}],players=new Map(),venues=new Map()
 let day
 rows.forEach((row,i)=>{
  const r=Object.fromEntries(keys.map((k,n)=>[k,row[n]]))
  const check=(ok,msg)=>{if(!ok)throw Error('Row '+(i+2)+' · '+msg)}
  check(row.length===keys.length,'Column count differs from the header.')
  day??=r.match_day
  check(day===r.match_day&&isDate(day),'Use one match date in YYYY-MM-DD.')
  const t=teams[['home','away'].indexOf(r.side)]
  check(t&&r.team&&(!t.name||t.name===r.team),'Use one team for each side.')
  t.name=r.team
  const id=r.player_id,status=r.status||'Unknown'
  check(id&&r.player&&roles.includes(r.position)&&['Injured','Suspended','Unavailable','Doubtful','Available','Unknown'].includes(status),'Check ID, name, position and status.')
  if(!players.has(id)){
   const player={id,name:r.player,team:r.team,pos:r.position,status,history:[]}
   players.set(id,player);t.players.push(player)
  }
  const p=players.get(id)
  check(p.team===r.team&&p.name===r.player&&p.pos===r.position&&p.status===status,'Inconsistent player profile or duplicate ID.')
  if(!r.played_on){check(!['minutes','started','goals','assists','sot'].some(k=>r[k]),'Appearance stats require a date.');return}
  check(isDate(r.played_on)&&r.played_on<day,'Appearances must precede match day.')
  check(!p.history.some(h=>h.day===r.played_on),'Duplicate appearance.')
  const venue=r.venue?.toLowerCase()||'',idx=r.side+r.played_on
  check(['home','away',''].includes(venue)&&(!venue||!venues.has(idx)||venues.get(idx)===venue),'Inconsistent venue.')
  if(venue)venues.set(idx,venue)
  const count=(field,max)=>{const v=r[field];if(v==='')return null;check(/^\d+$/.test(v)&&+v<=max,'Check '+field+'.');return +v}
  const minutes=count('minutes',130)
  check(minutes>0,'An appearance needs minutes played.')
  p.history.push({day:r.played_on,opponent:r.opponent,venue,minutes,start:count('started',1),goals:count('goals',30),assists:count('assists',30),sot:count('sot',30)})
 })
 if(!teams.every(t=>t.name)||teams[0].name===teams[1].name)throw Error('Include two distinct teams.')
 return {teams,day}
}
export function project(team,excluded=[],strict=false,venue='',decay=.84){
 const days=[...new Set(team.players.flatMap(p=>p.history.map(r=>r.day)))].sort().reverse().slice(0,10)
 const players=team.players.map(p=>{
  const recent=[...p.history].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,10)
  const history=recent.filter(r=>!venue||venue===r.venue)
  const stats=Object.fromEntries(fields.map(k=>{
   const known=history.filter(r=>r[k]!=null)
   const observedMinutes=known.reduce((n,r)=>n+r.minutes,0)
   const total=known.length?known.reduce((n,r)=>n+r[k],0):null
   return [k,{total,observedMinutes,per90:observedMinutes?90*total/observedMinutes:null,hits:known.filter(r=>r[k]>0).length,n:known.length}]
  }))
  const blocked=['Injured','Suspended','Unavailable'].includes(p.status)||(strict&&p.status==='Doubtful')||excluded.includes(p.id)
  const weight=days.reduce((v,d,i)=>{const r=recent.find(r=>r.day===d);return r?v+decay**i*(.64*(r.start===1)+.36*Math.min(1,r.minutes/90)):v},0)*(p.status==='Doubtful'?.7:1)
  const minutes=recent.reduce((n,r)=>n+r.minutes,0)
  return {...p,blocked,weight:+weight.toFixed(5),minutes,history,...stats}
 }).sort((a,b)=>b.weight-a.weight||b.minutes-a.minutes||a.id.localeCompare(b.id,undefined,{numeric:true}))
 let best=-1,xi=[],shape=''
 for(const numbers of shapes){
  const group=roles.map((pos,i)=>players.filter(p=>p.pos===pos&&!p.blocked&&p.minutes).slice(0,numbers[i])).flat()
  if(group.length!==11)continue
  const score=group.reduce((n,p)=>n+p.weight,0)
  if(score>best){best=score;xi=group;shape=numbers.slice(1).join('-')}
 }
 const leaders=fields.map(k=>xi.filter(p=>p[k].n>=3&&p[k].hits).sort((a,b)=>(b[k].hits+1)/(b[k].n+2)-(a[k].hits+1)/(a[k].n+2)||b[k].total-a[k].total||b.minutes-a.minutes)[0])
 return {players,xi,shape,leaders}
}

// Isolate the effect of availability by holding form and formation search fixed.
export function changes(team,view,decay=.84){
 const unrestricted=project({...team,players:team.players.map(p=>({...p,status:'Available'}))},[],false,'',decay)
 const out=unrestricted.xi.filter(v=>!view.xi.some(p=>p.id===v.id)).map(v=>view.players.find(p=>p.id===v.id))
 const into=view.xi.filter(v=>!unrestricted.xi.some(p=>p.id===v.id))
 return {comparable:unrestricted.xi.length===11&&view.xi.length===11,out,into,original:unrestricted.shape}
}
