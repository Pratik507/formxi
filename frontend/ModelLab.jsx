import {useState} from 'react'
import {FlaskConical} from 'lucide-react'
import {Select} from './shared'
import {leagues} from './logic.mjs'
import data from './season_lab.json'

const names={D1:'D1 · current',Extended:'Extended',Decay:'Recent',Warm:'Longer ratings',Promotion:'Promotion'}
const fmt=n=>n.toLocaleString('en-US')
const pct=(hits,n)=>n?(100*hits/n).toFixed(2)+'%':'—'
const sign=n=>n>0?'+'+n:String(n)

export default function ModelLab({league,Replay}){
 const [year,choose]=useState('0')
 const {rows,subsets,draws,affected}=data[league+'/'+year]
 const n=rows[0].n
 const best=Math.max(...rows.map(r=>r.correct))
 return <section className="panel content lab">
  <div className="line"><h2><FlaskConical/>Model comparison</h2>
  <Select label="Development season" value={year} set={choose} options={[['0','Both seasons'],['2023','2023/24'],['2024','2024/25']]}/></div>
  <p>{leagues[league]||'All five leagues'} · Every model covers the same {fmt(n)} matches. These are historical development results. D1 remains the default for pre-match picks.</p>
  <div className="scroll"><table><thead><tr><th>Method</th><th>Correct</th><th>Accuracy</th><th>Change vs D1</th><th>Log loss</th></tr></thead>
   <tbody>{rows.map(r=><tr key={r.name}><td data-label="Method">{names[r.name]}</td><td data-label="Correct">{fmt(r.correct)} / {fmt(n)}</td>
    <td data-label="Accuracy" className={r.correct===best?'good':''}><strong>{pct(r.correct,n)}</strong></td>
    <td data-label="Change vs D1">{r.name==='D1'?'Baseline':sign(r.gain-r.lost)+' picks'}</td><td data-label="Log loss">{r.logLoss.toFixed(5)}</td></tr>)}</tbody></table></div>
  <p className="note">Accuracy counts the most likely outcome. Log loss measures the probability assigned to the result that happened. Lower is better.</p>
  <details><summary>Draw predictions</summary><p>{fmt(draws)} games ended level. Expected draws sum each model’s draw probabilities. A draw pick means the model ranked a draw first.</p>
   <div className="scroll"><table><thead><tr><th>Method</th><th>Expected draws</th><th>Draw picks</th><th>Draws called correctly</th></tr></thead>
    <tbody>{rows.map(r=><tr key={r.name}><td data-label="Method">{names[r.name]}</td><td data-label="Expected draws">{r.drawSum.toFixed(1)}</td><td data-label="Draw picks">{r.calls}</td><td data-label="Draws called correctly">{r.hits} / {fmt(draws)}</td></tr>)}</tbody></table></div>
  </details>
  <details><summary>High confidence only · coverage</summary>
   <p>Each row selects its own games with a top probability of at least 70%. The last column scores D1 on that same selection.</p>
   <div className="scroll"><table><thead><tr><th>Selector</th><th>Matches</th><th>Coverage</th><th>Accuracy</th><th>D1 accuracy</th></tr></thead>
    <tbody>{subsets.map(s=><tr key={s.name}><td data-label="Selector">{names[s.name]}</td><td data-label="Matches">{s.n} / {fmt(n)}</td><td data-label="Coverage">{pct(s.n,n)}</td><td data-label="Accuracy">{pct(s.correct,s.n)}</td><td data-label="D1 accuracy">{pct(s.paired,s.n)}</td></tr>)}</tbody></table></div>
  </details>
  <details><summary>Promoted teams · {fmt(affected[0].n)} matches</summary>
  <p>Promotion adds goal difference per match from the previous second division. Its influence halves every ten top-flight matches. Extended got {affected[0].correct} right and Promotion got {affected[1].correct} right on the same {fmt(affected[0].n)} matches involving a promoted team.</p></details>
  <details><summary>What changed in each model</summary>
  <p>Extended adds 7,201 earlier matches to the ratings and classifier. Recent uses the same games but halves the classifier weight for every two seasons of age. Longer ratings retains the shorter classifier history. All five methods forecast resumed games at the original kickoff.</p>
  <p>Across both seasons, Extended gained 48 correct picks and lost 36. The change of +0.34 percentage points had a 95% interval of −0.03 to +0.71 points from 20,000 paired samples of 37-day periods. This leaves the improvement uncertain.</p></details>
  {Replay&&<Replay key={league+'/'+year} league={league} year={year}/>}
 </section>
}
