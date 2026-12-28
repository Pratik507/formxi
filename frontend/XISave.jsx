import {useState} from 'react'
import {Download} from 'lucide-react'
import {makeRecord,fixtureFor} from './xi.mjs'
import book from './book.json'

export default function XISave({data,manual}){
 const [observed,setTime]=useState('')
 const [source,setSource]=useState('')
 const [msg,show]=useState('')
 let fixture
 try{fixture=fixtureFor(data,book.games)}
 catch(e){return <p className="note">XI export · {e.message}</p>}
 function save(){
  try{
   if(!observed)throw Error('Enter the date and time you checked the data.')
   const record=makeRecord({data,games:book.games,observed:new Date(observed+'Z').toISOString(),source,manual})
   const href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}))
   const a=document.createElement('a')
   a.href=href
   a.download='FormXI-'+fixture.id+'-XI.json'
   a.click()
   setTimeout(()=>URL.revokeObjectURL(href),15000)
   show('Export prepared for both teams. Verify the timestamp independently before scoring.')
  }catch(e){show(e.message)}
 }
 return <details className="capture"><summary>Save both projected XIs before kickoff</summary>
  <p>Scheduled kickoff · {new Date(fixture.start).toUTCString()}. Save before either official lineup appears. This private JSON includes both squads, player histories, reported availability and two projections per team. It stays on your device.</p>
  <div className="actions">
   <label>Data checked at (UTC)<input type="datetime-local" value={observed} onChange={e=>setTime(e.target.value)}/></label>
   <label>Source name<input type="text" value={source} maxLength={150} onChange={e=>setSource(e.target.value)}/></label>
   <button className="bright" onClick={save}><Download size={16}/>Save XI record</button>
  </div>
  <p className="note">Use only information available at the time entered. A local timestamp alone cannot prove when the file was created. Exports stay outside the match accuracy figures.</p>
  <p role="status">{msg}</p>
 </details>
}
