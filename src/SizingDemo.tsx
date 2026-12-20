import {duties,formatLimit,sourceFor,type Conditions,type Duty} from './demoSizing'
import {partDefaults,topics,isTopic,byTopic,type Factors} from './componentSizing'
import type {Row} from './PluginDemo'
import {BookOpen,ShieldCheck,AlertTriangle} from 'lucide-react'
import './sizingDemo.css'

type BarProps={c:Conditions,change:(v:Conditions)=>void}
function PartControls({c,change}:BarProps){
 const all=byTopic(c.duty),f=c.factors??partDefaults(c.duty)
 const {rule,low,high}=all[0]
 const set=(v:Partial<Factors>)=>change({...c,factors:{...f,...v}})
 const axes=[...new Set(all.map(r=>r.axis))]
 const available=all.filter(r=>r.axis===f.axis)
 const variants=[...new Set(available.map(r=>r.variant))]
 const numbers=(a:number[])=>[...new Set(a)].sort((a,b)=>a-b)
 const threads=numbers(available.filter(r=>!f.variant||r.variant===f.variant).map(r=>r.thread).filter(Boolean))
 const options=numbers(all.map(r=>r.args[0]))
 const numeric=(field:'x'|'y',title:string,max=10000)=><label>{title}<input aria-label={title} type="number" step="0.01" min={0} max={max} value={Number.isNaN(f[field])?'':f[field]} onChange={e=>set({[field]:e.target.valueAsNumber})}/></label>
 const discrete=({height:'Height (mm)',span:'Spreader span (mm)',radius:'Bend radius',clevis:'Mating strut'} as Record<string,string>)[rule]
 const continuous=({spring:'Movement (mm)',constant:'Movement (mm)',brace:'Movement (mm)',flange:'Flange width (mm)',strut:'Pin centres (mm)',short:'Pin centres (mm)',length:'Overall length (mm)',slide:'Movement X (mm)'} as Record<string,string>)[rule]
 return <>
 {axes.length>1&&<label>Load direction<select aria-label="Load direction" value={f.axis} onChange={e=>set({axis:e.target.value,variant:'',thread:0})}>{axes.map(a=><option key={a}>{a}</option>)}</select></label>}
 {variants.length>1&&<label>Component type<select aria-label="Component type" value={f.variant} onChange={e=>set({variant:e.target.value,thread:0})}>
 {['strap','chair','PBL'].includes(c.duty)&&<option value="">Compare types</option>}
 {variants.map(v=><option key={v}>{v}</option>)}</select></label>}
 {threads.length>0&&<label>Mating thread<select aria-label="Mating thread" value={f.thread} onChange={e=>set({thread:Number(e.target.value)})}><option value="0">Auto by load</option>{threads.map(n=><option key={n} value={n}>M{n}</option>)}</select></label>}
 {discrete&&<label>{discrete}<select aria-label={discrete} value={f.x} onChange={e=>set({x:Number(e.target.value)})}>{options.map(n=><option key={n} value={n}>{rule==='radius'?n+' D':rule==='clevis'?'RS-'+n:n}</option>)}</select></label>}
 {continuous&&numeric('x',continuous,rule==='slide'?37.5:rule==='brace'?70:10000)}
 {rule==='spring'&&<><label>Hot movement<select aria-label="Hot movement" value={c.down?'down':'up'} onChange={e=>change({...c,down:e.target.value==='down'})}><option value="up">Up</option><option value="down">Down</option></select></label>{numeric('y','Variation limit (%)',100)}</>}
 {rule==='slide'&&numeric('y','Movement Y (mm)',37.5)}
 <div className="sdScope"><strong>Component only</strong><span>{all[0].od?'Exact bare pipe OD required. ': 'The pipe and carrier illustrate the connection. '}{rule==='spring'?'Use the hot load. ':rule==='slide'?'Enter travel in each direction up to 37.5 mm. ':rule==='constant'?'Travel includes a reserve of 25 mm or 10%, whichever is greater. ':''}{low===high?'Demo at '+low+' °C only. ':''}Confirm the full assembly with PHS.</span></div>
 </>
}
export function ConditionsBar({c,change,locked=false}:BarProps&{locked?:boolean}){
 const pick=(duty:Duty)=>change({...c,duty,factors:isTopic(duty)?partDefaults(duty):undefined,down:false})
 return <div className="sdConditions">
 {!locked&&<label>Support arrangement<select aria-label="Support arrangement" value={c.duty} onChange={e=>pick(e.target.value as Duty)}>
 <optgroup label="Pipe connections">{Object.entries(duties).filter(([id])=>!isTopic(id)).map(([id,title])=><option key={id} value={id}>{title}</option>)}</optgroup>
 <optgroup label="Components · check individual ratings">{Object.entries(topics).map(([id,title])=><option key={id} value={id}>{id==='strap'?'PA11–19':id==='chair'?'PR5 / PR6':id} · {title}</option>)}</optgroup></select></label>}
 <label>Service temperature (°C)<input type="number" min={-196} max={600} step="1" aria-label="Service temperature (°C)" value={Number.isNaN(c.temp)?'':c.temp} onChange={e=>change({...c,temp:e.target.valueAsNumber})}/></label>
 {(c.duty==='auto'||c.duty==='saddle')&&<label>Saddle thickness<select aria-label="Saddle thickness basis" value={c.listed?'listed':'nominal'} onChange={e=>change({...c,listed:e.target.value==='listed'})}>
 <option value="nominal">Nominal series</option><option value="listed">Listed thickness</option></select></label>}
 {c.duty.startsWith('CGS-')&&<label>HD PUF density<select aria-label="HD PUF density" value={c.density} onChange={e=>change({...c,density:Number(e.target.value)})}>{[160,240,320].map(v=><option key={v} value={v}>{v} kg/m³</option>)}</select></label>}
 {isTopic(c.duty)&&<PartControls c={c} change={change}/>}
 </div>
}
export function SelectionPanel({row,reason,rows,choose,reference}:{reference?:{id:string,page:number},row?:Row,reason:string,rows:Row[],choose:(tag:string)=>void}){
 if(!row?.limit)return <section className="sdResult sdHold" role="status"><AlertTriangle size={22}/><div><strong>Selection on hold</strong>
 <p>{reason||'Check the pipe, insulation and load.'}</p><p>Only sizes that pass the selected catalogue checks can run here. Use Catalogue · 99 for illustration only.</p>{reference&&<a href={sourceFor(reference.id,reference.page)} target="_blank" rel="noreferrer"><BookOpen size={16}/>PHS catalogue · PDF p. {reference.page}</a>}</div></section>
 const usage=100*row.load!/row.limit
 return <section className="sdResult" aria-label="Catalogue selection">
 <div className="sdProduct"><small><ShieldCheck size={16}/> {row===rows[0]?'First catalogue match':'Alternative match'}</small><strong>{row.size}</strong>
 <span>{row.title}</span></div>
 <div className="sdRating">
 <small>{row.axis??(row.code.startsWith('CGS-')?'Bearing':/^(RY|RP)/.test(row.code)?'Restraint':'Vertical')} load · {row.temp} °C</small>
 <strong>{row.load} / {formatLimit(row.limit)} kN</strong>
 <div><i style={{width:usage+'%'}}/></div>
 <span>{Math.ceil(usage*10)/10}% of limit{row.size?.match(/^PA[23467]-/)?' · '+row.step+' °C column':''}</span></div>
 <div className="sdDetail"><a target="_blank" rel="noreferrer" href={sourceFor(row.code,row.page!,row.book)}><BookOpen size={16}/>PHS catalogue · PDF p. {row.page}</a>
 <p>{row.note}</p></div>
 {rows.length>1&&<div className="sdCompare"><span>Compare sizes</span>{rows.map(m=><button key={m.tag} aria-pressed={m===row} onClick={()=>choose(m.tag)}>{m.size}</button>)}</div>}
 </section>
}
