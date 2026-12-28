import {graded} from './graded.mjs'
import {codes,dayAt,leagueIds,reconcile,zones} from './logic.mjs'
import book from './book.json' with {type:'json'}
import aliases from './names.json' with {type:'json'}

const cacheKey='formxi.final.2026-12-25'
const duration=30*60*1000
const sources=Object.fromEntries(leagueIds.map(l=>[l,'https://raw.githubusercontent.com/openfootball/football.json/master/2026-27/'+codes[l]+'.1.json']))
const valid=n=>Number.isInteger(n)&&n>=0&&n<=99
export function fromCache(data,now){
 const results=Object.fromEntries(Object.entries(graded).filter(([,v])=>v.observed<=now))
 for(const g of book.games){
  const r=data?.results?.[g.id]
  if(!r||results[g.id]||r.fixture!==g.id||r.date!==g.date||r.source!==sources[g.league])continue
  if(!valid(r.home)||!valid(r.away)||!Number.isSafeInteger(r.observed)||r.observed>now||dayAt(r.observed,zones[g.league])<=g.date)continue
  results[g.id]=r
 }
 return results
}
export async function refresh(now=Date.now(),request=fetch){
 let cache={}
 try{cache=JSON.parse(localStorage.getItem(cacheKey))||{}}catch{}
 const results=fromCache(cache,now)
 const feeds={}
 await Promise.all(leagueIds.map(async l=>{
  const today=dayAt(now,zones[l])
  if(!book.games.some(g=>g.league===l&&g.date<today&&!results[g.id]))return
  const prior=cache.feeds?.[l]
  if(prior&&prior.time<=now&&prior.time>now-duration&&prior.day===today){
   feeds[l]=prior
   return
  }
  const ctrl=new AbortController()
  const timer=setTimeout(()=>ctrl.abort(),8000)
  let note=null
  try{
   const res=await request(sources[l],{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal})
   if(!res.ok)throw Error()
   const {updates,conflicts}=reconcile((await res.json()).matches,l,aliases[l],book.games,results,now,sources[l])
   for(const update of updates)results[update.fixture]=update
   if(conflicts)note='Some scores need review'
  }catch{note='Results unavailable'}
  finally{clearTimeout(timer)}
  feeds[l]={time:now,day:today,note}
 }))
 try{localStorage.setItem(cacheKey,JSON.stringify({results,feeds}))}catch{}
 return {results,feeds:Object.values(feeds)}
}
