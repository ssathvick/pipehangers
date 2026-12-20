import {linkedFigure,profile,resetFigure} from './accessories'
import type {Criteria} from './selection'
import {useCatalog} from './publicCatalog'

export function ComponentFields({s,change,fixed=false,project=false}:{s:Criteria,change:(x:Criteria)=>void,fixed?:boolean,project?:boolean}){
 const {items}=useCatalog()
 const id=s.figure
 const {variant,variants,first,axes,records}=profile(id,s.variant)
 const list=items.filter(p=>linkedFigure(p.id)).sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}))
 const drop=(k:string,label:string,options:string[],blank?:string)=><label className="field">{label}<select value={s[k]??''} onChange={e=>change(k==='variant'?resetFigure(id,e.target.value):{[k]:e.target.value})}>
 {blank&&<option value="">{blank}</option>}{options.map(x=><option key={x} value={x}>{k==='thread'?'M'+x:x}</option>)}</select></label>
 const number=(k:string,label:string,min=0)=><label className="field">{label}<input required type="number" min={min} step="any" value={s[k]??''} onChange={e=>change({[k]:e.target.value})}/></label>
 return <>
 {!fixed&&<label className="field wide">Catalog component<select value={id||''} onChange={e=>change(resetFigure(e.target.value))}><option value="">Select a component</option>{list.map(p=><option key={p.id} value={p.id}>{p.id} · {p.name}</option>)}</select></label>}
 {variants.length>1&&drop('variant','Figure / pattern',variants)}
 {axes.length>1&&drop('forceAxis','Single load direction',axes)}
 {first?.r&&drop('thread',id==='UA6'?'Bolt size':'Connection size',[...new Set(records.map(r=>String(r.r)))].sort((a,b)=>+a-+b),first.fit?'Choose thread':'By load')}
 {first?.refs&&drop('spanS','Rod centres (mm)',Array.from({length:12},(_,i)=>String(250*(i+1))),'Choose span')}
 {first?.pin&&drop('strutSize','Connected strut',records.map(r=>'RS-'+r.code.split('-')[1]),'Choose RS size')}
 {first?.flange&&number('flange','Flange width (mm)',63)}
 {first?.radii&&drop('radius','Bend radius (×D)',['1.5','3','5'])}
 {first?.height&&drop('height','Pedestal height (mm)',['500','1000','1500','2000','2500','3000'],'Choose height')}
 {first?.adjust&&number('height','Installed height (mm)',1)}
 {['RA1','RA17','RA18','RA17A','RA18A','RA19'].includes(variant)&&number('eyeLength','Overall length (mm)',1)}
 {first?.lag!=null&&number('lagging','Insulation (mm)')}
 {first?.ins&&<label className="field">Nominal insulation (mm)<input readOnly value={first.ins}/></label>}
 {first?.nb&&!project&&number('nb','Nominal bore (mm)',1)}
 {!project&&(first?.temp||['PA8','PA11','PA13','PA15','PA16-STRAP','PA17','PA18','PA20','PA21'].includes(id))&&number('temp','Temperature (°C)')}
 {first?.fit&&<p className="help wide">Dimensional fit only. Capacity remains on hold and the entered load cannot qualify this part.</p>}
 {first?.refs&&<p className="help wide">Total beam load. Only clear reference cells at marked spans are available. Verify section, reactions and connections.</p>}
 {id==='UA6'&&<p className="help wide">Enter the load on one clamp. Verify flange thickness and the load split with PHS.</p>}
 {id==='PS'&&<p className="help wide">Single table rating only. Combined, axial, uplift and guide forces require an independent check.</p>}
 </>
}
