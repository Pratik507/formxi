// Post-match labels for scoring ONLY. No dependency from the projection code.
import book from './book.json' with {type:'json'}
const observed=Date.parse('2026-12-28T04:19:39Z')
const receipts=[
 ['reg26-7','Coventry City','Chelsea',1,3,'https://www.ccfc.co.uk/news/2026/december/27/coventry-city-1-3-chelsea-/'],
 ['reg26-8','Crystal Palace','Arsenal',1,1,'https://www.cpfc.co.uk/match/2645357/men/premier-league/2026-27/crystal-palace-vs-arsenal-2026-12-27/'],
 ['reg26-9','Manchester United','Nottingham Forest',2,0,'https://www.premierleague.com/en/news/4808224/report-manchester-united-2-nottingham-forest-0']
]
export const graded={...book.initial}
for(const [fixture,h,a,home,away,source] of receipts){
 const g=book.games.find(v=>v.id===fixture)
 if(!g||g.home!==h||g.away!==a||g.league!==39||g.date!=='2026-12-27'||!g.start||g.start>=observed||graded[fixture])throw Error('Fixture mismatch')
 graded[fixture]={fixture,home,away,source,observed,date:g.date}
}
