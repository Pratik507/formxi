import {useId} from 'react'
import book from './book.json'
const colors={
 39:'cc1b35/171e29 df1635+fafafa 852448+8edafa e32936/ffffff 1263ce/ffffff 1554ec 83d6ff+f2f9ff 1649b2/e82839 1252e8 fffcf5+22262b e99117/171d25 175fe1 ffffff+f4dc55 d51935 78c9f9+fcfcfc dd1f36 ffffff/161b24 ea2537 ea2537/ffffff f8faff+111d37',
 140:'2670e3/ffffff ed2638/ffffff e32c3a/ffffff 173fa2/a61d50 80dcff eef1ea+188e40 2060db/ffffff 134ada 1648a8/a5132c 7ad2fd/ffffff cb1837 1557cf/ffffff fffdf8+e52839 008d5e/f5fff4 f8f9fa+fbd14f 108e5e+ffffff 2270df/ffffff f5f6f7+e3222c f6f6f1+1f2225 ffe348',
 78:'ffffff+e52b37 e03337+12191e e92a3b fde444+161617 ffffff+1cab60 1d2028/e5263b f9fafc+e8293a 1f56d6 ffffff+db2539 ed1730 f8f8ff+e62946 ed2c40 193a79/111722 f8faf9+121419 115dd3 eb3146 f7f8fc+e23042 119563+ffffff',
 135:'dc1e29/13171e 1769d3/111621 b62332/162549 a9263c/1a2b48 1744ae 743bc8 fee234+0561d4 9e293a/142343 1556d7/111823 f7f7f7/10161c 7cceec e5bd17/e4312a eb2938+f8fcff 179fe2 fbfafa+1a1e25 991a2f+ffa32c 119455/161923 882231 f4f6f8/22252b 222327+de7939',
 61:'fdfdfd/17171c f6fdff+2764dd ee2c39 6cc8e7/122443 fbd01a/e23333 fde448/cc1623 db2736 ff792d f1f3f6+e12736 d9232e/13181f fafbfc+1247bf f9fbfb+4fbce9 172c5c 16388b/e02742 e82038+171923 1d62cc 834ada 1c66df'
}
export function Kit({name,size=24}){
 const {league,idx}=book.clubs[name]
 const code=colors[league].split(' ')[idx]
 const [a,b]=code.split(/[+/]/).map(x=>'#'+x)
 const id='kit'+useId().replace(/[^a-zA-Z0-9]/g,'')
 const path='M33 9 L23 12 Q18 13 15 18 L3 38 L18 47 L25 37 L23 84 Q50 90 77 84 L75 37 L82 47 L97 38 L85 18 Q82 13 77 12 L67 9 L59 6 Q50 13 41 6 Z'
 return <svg width={size} height={size} viewBox="0 0 100 94" aria-hidden="true" className="kit">
 <defs><clipPath id={id}><path d={path}/></clipPath>
 <linearGradient id={id+'s'} x1="0" y1="0" x2="1" y2=".12">{[[0,'white',.22],[.13,'white',.04],[.23,'#061221',.33],[.3,'white',.09],[.42,'#111',.08],[.65,'white',.1],[.78,'#000',.3],[.9,'white',.12],[1,'#111',.12]].map(([o,c,v])=><stop key={o} offset={o} stopColor={c} stopOpacity={v}/>)}</linearGradient></defs>
 <path d={path} fill={a} stroke="#ffffff" strokeOpacity=".28" strokeWidth=".8"/>
 <g clipPath={'url(#'+id+')'}>
 {code.includes('/')&&<path d="M32 8v82 M50 8v82 M68 8v82" stroke={b} strokeWidth="9"/>}
 {code.includes('+')&&<path d="M18 8Q32 15 24 41L17 50 0 39zM82 8Q68 15 76 41L83 50 100 39z" fill={b} opacity=".94"/>}
 <path d="M21 43l-18-10m76 10 18-10M24 81q28 5 52 0" stroke={b||'white'} strokeWidth="2" fill="none" opacity=".75"/>
 <path d="M25 37l2 35 6 7-4-24 6-10zM75 36l-5 19-4 24 5-5zM25 77l32-7-30 3z" fill="#0a1733" opacity=".14"/>
 <path d={path} fill={'url(#'+id+'s)'}/>
 <path d="M37 5Q50 29 63 5" fill="#111a2c" stroke={b||'#e7efff'} strokeWidth="2.5"/>
 {size>35&&<g fill={a[1]==='f'?'#172539':'#fff'} opacity=".92"><path d="M60 26l4-1 4 1v4q0 3-4 5-4-2-4-5z"/><path d="M32 29h7v2h-7z"/></g>}
 </g></svg>
}
export function Flag({id}){return <span aria-hidden="true" className={'flag f'+id}/>}
