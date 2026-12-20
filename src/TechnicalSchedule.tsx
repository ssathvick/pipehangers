import {useState} from 'react'
import {cryoKey,pipeBasisNote,steelPipe} from './steelPipe'
import {evidence} from './specialEvidence'
import holds from './serviceHolds.json'
import './engineering.css'
import source from './supportTables.json'
import dimensions from './mountingTables.json'
import sizing from './sizing.json'
import tables from './tables.json'
import {springHold,rates,min,max} from './selection'
import {limitedRisers,temperatureSteps} from './riserLimits'

type Series=Record<string,(number|string)[]>
const column:Record<string,string>={
 PR1:'DN|A|B|C|D|kgf|kN',PR4:'DN|A|B|C|D|kgf|kN',
 PR2:'DN|A min|A max|B|C|D|E|F|G|kgf|kN',PR3:'DN|A|B|C|D|E|F|H|kgf|kN',
 PR5:'DN|A|B|C|Section|kgf|kN',PR6:'DN|A|B|Bolt|Section|kgf|kN',
 PCS:'DN|A|B|C|Insulation|Fig 361|Fig 356|kgf|kN',
 PA21:'B|C|D|E|ØF|Bolt|500|1000|1500|2000|2500|3000',
 LUG:'DN|W × T|A|ØD|B · 1.5D|B · 3D|B · 5D|kgf|kN'
}
const anchor=['ANCHOR','HST','HUC','HSL-TZ','HVA']
const mounting=['VU1','VU2','HFMT','VUB']
const pages=[4,7,10,15,19,23,27,29]
const book='pipeclamps-ancillaries-load-group'
function Matrix({head,rows}:{head:string,rows:(string|number)[][]}){
 return <div className="scheduleScroll" tabIndex={0}><table><thead><tr>{head.split('|').map((s,i)=><th key={i}>{s}</th>)}</tr></thead>
 <tbody>{rows.map((row,i)=><tr key={i}>{row.map((x,j)=><td key={j}>{x}</td>)}</tr>)}</tbody></table></div>
}
export default function TechnicalSchedule({family,code,dn,released}:{family:string,code:string,dn?:number,released?:boolean}){
 const [key,change]=useState(''),[span,set]=useState('800')
 const item=evidence[family]
 if(item)return <section className="engSchedule">
  <h3>{item.topic}</h3><p>{item.verified}</p><p className="scheduleHold"><strong>{released?'Original catalogue question':'Connection on hold'}</strong><br/>{item.required}</p>
  <a className="engLink" href={'/catalogues/'+item.ref} target="_blank" rel="noopener">PHS reference · p. {item.ref.split('=')[1]}</a>
 </section>
 const riser=limitedRisers.find(r=>r.code===code)
 let options:string[]=[],head='',note='',rows:(string|number)[][]=[],pdf=book,page=0,title='Catalogue dimensions'
 let holdKey='',bore=0
 const choose=()=>options.includes(key)?key:options[0]
 const pcs=family.startsWith('PCS'),cryo=family.startsWith('CGS-')
 if(riser){
  title='Published effort · kgf'
  head='°C|Printed kgf|Sizing'
  rows=riser.printed.map((v,i)=>[temperatureSteps[i],v,i<riser.start||i>riser.end?'Hold':'Available'])
  note=riser.rods+' rods · '+riser.note
 }else if(cryo){
  title='Vertical bearing at 60° · kN'
  options=Object.keys(sizing.cryo).map(v=>v==='12.5'?'15':v).sort((a,b)=>+a-+b)
  head='kg/m³ ∖ length|150|300|450|600'
  const id=dn?String(dn):choose()
  bore=+id
  holdKey=family+' · DN'+id
  rows=(sizing.cryo as Record<string,number[][]>)[cryoKey(+id)].map((r,i)=>[[160,240,320][i],...r])
  note='DN '+id+' · PUF 80, 100, 130, 150, 180, 200 or 250 mm. −196 to 100 °C. Vertical load only.'
  pdf='phspl-cryogenic';page=2
 }else if(column[pcs?'PCS':family]){
  const group=pcs?'PCS':family
  const prefix=family==='LUG'?'PA16-':family==='PCS'?'PCS ':family.replace('PCS-','PCS ')+'-'
  options=Object.keys(source).filter(k=>k.startsWith(prefix))
  const id=dn?code:choose()
  holdKey=id
  head=column[group]
  rows=[(source as Series)[id]]
  bore=+rows[0][0]
  if(pcs){page=/PCS [ABC]/.test(id)?100:101;note=(page===100?'B refers to PR4 and C to PR1. ':'B refers to PR5 and C to PR2. ')+'Use actual insulation thickness. Confirm the mating roller separately.'}
  if(group.startsWith('PR'))page=102+Math.floor((Number(group.at(-1))-1)/2)
  if(group==='PA21')page=95
  if(group==='LUG')page=99
  if(family==='LUG')note='Signed offsets from the elbow diagram. Verify the radius, wall stress and weld before use.'
  if(family==='PA21')note='Loads in kg at height A, 500–3000 mm. Select and check the head, concrete fixes and pedestal separately.'
 }else if(anchor.includes(family)){
  const prefix=family==='HVA'?'HSL / HVA':family
  const list=Object.entries(dimensions.anchors).filter(([k])=>family==='ANCHOR'||k.startsWith(prefix+' '))
  rows=list.map(([k,v])=>[k,...v]);head='Mark|A max|B|C|D'
  note='Historical dimensions only. Confirm the shared HSL / HVA table identity, current approvals, embedment, substrate and reactions before specification.'
 }else if(mounting.includes(family)){
  const codes=(dimensions.models as Record<string,string[]>)[family]
  options=[...new Set(codes.map(k=>k.split('-').slice(0,2).join('-')))]
  const id=choose(),i=+id.split('-')[1],col=family==='HFMT'?0:family==='VUB'?2:1
  pdf='constant';page=17+2*pages.findIndex(n=>n>=i)
  head='Movement|Table effort (N)|'+['J4','A3','J8'][col]+' (mm)'
  const series=(dimensions.movement as Record<string,Record<string,(number|null)[]>>)[i]
  rows=Object.entries(series).filter(([,v])=>v[col]!=null).map(([movement,v])=>[movement,(tables.constant as Record<string,number[]>)[movement][i-1],v[col]!])
  title='Movement at zero rotation'
  note=codes.filter(k=>k.startsWith(id+'-')).join(' · ')+'. Table lookup only. Confirm mount, rating, pivot, travel reserve and connection before selection.'
 }else if(family==='VSF'||family==='VSG'){
  options=Object.keys(dimensions.spring)
  const id=choose(),i=+id[2]-1,j=+id.split('-')[1]-1,hold=springHold(i,j),g=family==='VSG'
  const r=(dimensions.spring as Series)[id],z=+span/400-2
  pdf='variable-effort-supports';page=9+2*i
  const factor=g?2:1
  title='Spring mounting schedule'
  head='Property|Catalogue value'
  rows=(g?['AA','Gap W','Beam BB','Weight (kgf)']:['J at minimum load','Body L','Base S','PCD P','Bolt centres U','Base thickness V','Load pad Y','Pad thickness Z','Weight (kgf)','RTO at minimum load'])
    .map((k,n)=>[k,g?r[[10,11,12+z,15+z][n]]:r[n]])
  if(!hold)rows.push(['Rate (N/mm)',+(rates[i][j]*factor).toFixed(5)],['Effort range (N)',+(min[j]*factor).toFixed(2)+' – '+ +(max[j]*factor).toFixed(2)])
  note=hold||(g?'Type G uses twice the tabulated effort and rate. Add unit weight to the pipe load. Verify beam, span and reactions.':'F1 only. Verify the supported item and load pad. F2–F4 need manufacturer dimensions.')
 }else return null
 const pipe=steelPipe(family,bore)
 const hold=(holds as Record<string,string>)[holdKey]
 return <section className="engSchedule">
  <h3>{title}</h3>
  {!!options.length&&!dn&&<label>{cryo?'Nominal bore':'Catalogue size'}<select value={choose()} onChange={e=>change(e.target.value)}>{options.map(s=><option key={s}>{s}</option>)}</select></label>}
  {family==='VSG'&&<label>Maximum centres (mm)<select value={span} onChange={e=>set(e.target.value)}>{[800,1200,1600].map(x=><option key={x}>{x}</option>)}</select></label>}
  {pipe&&<><p>{pipeBasisNote(family,bore)}</p><a className="engLink" href={pipe.url} target="_blank" rel="noopener">Steel pipe dimensions · Victaulic</a></>}
  {hold&&<p className="scheduleHold">{released?'Original catalogue question':'Connection on hold'} · {hold}</p>}
  <Matrix head={head} rows={rows}/>
  <small>Dimensions in mm unless shown. {note}</small>
  {page>0&&<a className="engLink" href={'/catalogues/'+pdf+'.pdf#page='+page} target="_blank" rel="noopener">Open table · p. {page}</a>}
 </section>
}
