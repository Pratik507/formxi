import {graded} from './graded.mjs'
import {base,fixturesURL,fetchFeed,linkedFixture,parseList} from './live.mjs'
import {codes,dayAt,leagueIds,reconcile,zones} from './logic.mjs'
import book from './book.json' with {type:'json'}
import aliases from './names.json' with {type:'json'}

const cacheKey='formxi.final.2026-12-25'
const duration=30*60*1000
const sources=Object.fromEntries(leagueIds.map(l=>[l,'https://raw.githubusercontent.com/openfootball/football.json/master/2026-27/'+codes[l]+'.1.json']))
// A match cannot have finished sooner than this after kickoff.
const played=105*60*1000
const live=base+'/'
const valid=n=>Number.isInteger(n)&&n>=0&&n<=99
export function fromCache(data,now){
 const results=Object.fromEntries(Object.entries(graded).filter(([,v])=>v.observed<=now))
 for(const g of book.games){
  const r=data?.results?.[g.id]
  if(!r||results[g.id]||r.fixture!==g.id||r.date!==g.date)continue
  if(!valid(r.home)||!valid(r.away)||!Number.isSafeInteger(r.observed)||r.observed>now)continue
  const final=r.source===live?g.start&&r.observed>=g.start+played:r.source===sources[g.league]&&dayAt(r.observed,zones[g.league])>g.date
  if(!final)continue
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
 // Settle today's matches as soon as SportScore marks them finished.
 const due=book.games.filter(g=>!results[g.id]&&g.start&&now-g.start>=played&&now-g.start<7*86400000)
 const pages=new Set(due.map(g=>fixturesURL(g.league,new Date(g.start).toISOString().slice(0,10))))
 await Promise.all([...pages].map(async url=>{
  try{
   const {payload}=await fetchFeed(url,request,now)
   for(const m of parseList(payload,false,now)){
    const g=m.finished&&m.score&&linkedFixture(m,due)
    if(g&&m.score.every(valid))results[g.id]={fixture:g.id,date:g.date,home:m.score[0],away:m.score[1],observed:now,source:live}
   }
  }catch{}
 }))
 try{localStorage.setItem(cacheKey,JSON.stringify({results,feeds}))}catch{}
 return {results,feeds:Object.values(feeds)}
}
