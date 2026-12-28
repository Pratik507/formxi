import {dayAt,normalize,zones} from './logic.mjs'
import {project} from './players.mjs'
export const variants={standard:0.84,recent:0.60}

export function fixtureFor(data,games){
 if(data.example)throw Error('This practice squad cannot be registered.')
 const [h,a]=data.teams.map(t=>normalize(t.name))
 const list=games.filter(g=>normalize(g.home)===h && normalize(g.away)===a && (g.date===data.day||g.day===data.day))
 if(!h||!a||h===a||list.length!==1)throw Error('Use the registered home and away names and match date. A unique fixture is required.')
 const g=list[0]
 if(!Number.isSafeInteger(g.start)||!zones[g.league]||dayAt(g.start,zones[g.league])!==data.day)throw Error('A confirmed kickoff on this local match day is required.')
 return g
}

export function makeRecord({data,games,observed,source,now=Date.now(),manual=false}){
 if(manual)throw Error('Reset manual exclusions and the doubtful-player override first.')
 const g=fixtureFor(data,games)
 if(!Number.isSafeInteger(now)||now>=g.start)throw Error('The scheduled kickoff has passed.')
 if(!source?.trim()||source.length>150)throw Error('Add the data source name.')
 const then=Date.parse(observed)
 if(!Number.isFinite(then)||new Date(then).toISOString()!==observed||then>now)throw Error('Check when the data was observed. It cannot be in the future.')
 const cutoff=dayAt(then,zones[g.league])
 const teams=data.teams.map(t=>{
  if(t.players.some(p=>p.history.some(r=>r.day>=cutoff)))throw Error('Appearance dates must precede the observation day in the league’s time zone.')
  const projections=Object.fromEntries(Object.entries(variants).map(([method,decay])=>{
   const v=project(t,[],false,'',decay)
   if(v.xi.length!==11||new Set(v.xi.map(p=>p.id)).size!==11)throw Error('Both teams need 11 eligible starters.')
   return [method,{shape:v.shape,ids:v.xi.map(p=>p.id)}]
  }))
  const available=t.players.filter(p=>p.status!=='Unknown').length
  return {name:t.name,players:t.players,projections,knownStatus:available,total:t.players.length}
 })
 // Browser timestamps are self-reported. Independent evidence of receipt is required for research.
 return {format:'formxi-xi-1',stage:'unverified',fixture:g.id,league:g.league,matchDay:data.day,
         kickoff:new Date(g.start).toISOString(),observed,captured:new Date(now).toISOString(),
         source:source.trim(),variants,teams}
}
