import {cryoKey,pipeBasisNote} from './steelPipe.ts'
import blocked from './serviceHolds.json' with {type:'json'}
import schedule from './supportTables.json' with {type:'json'}
import data from './sizing.json' with {type:'json'}
import {product} from './catalog.ts'
import type {Criteria,Match} from './selection.ts'

export const componentMode=10
export type Row={id:string,v:string,code:string,p:number,box:number[],cap?:number,fit?:boolean,r?:number,nb?:number,od?:number,ins?:number,axial?:number|null,transverse?:number|null,lateral?:number,height?:number,temp?:number,lag?:number,flange?:number,style?:string,pin?:number,adjust?:number[]|null,radii?:number[],refs?:string}
const byId=new Map<string,Row[]>()
for(const r of data.rows as Row[]){
 if(!byId.has(r.id))byId.set(r.id,[])
 byId.get(r.id)!.push(r)
}
const names=new Map((data.rows as Row[]).map(r=>[r.code,r]))
export function lookup(label:string){return names.get(label.split(' · ')[0])??names.get(label)}
export const optionsFor=(id:string)=>id==='PCS'?[...byId.keys()].filter(v=>v.startsWith('PCS-')):[...new Set(byId.get(id)?.map(r=>r.v))]
export const linkedFigure=(id:string)=>byId.has(id)||id==='PCS'
export const canSize=(id:string)=>linkedFigure(id)||(!!product(id)&&product(id).mode>=0&&id!=='HS')
export function holdReason(id:string){
 if(id==='HS')return 'PHS must supply snubber models, dynamic ratings, stroke, lock-up velocity and end connections.'
 if(['HFMT','VU1','VU2','VUB'].includes(id))return 'Confirm the permitted frame, mounting, travel and pivot dimensions for this constant support.'
 if(id==='VSG')return 'Confirm the paired spring reactions, beam and connection schedule for Type G.'
 if(id==='COUNTERWEIGHT')return 'A project-specific lever and counterweight design is required.'
 if(id==='TR')return 'Trunnions need an approved branch, moment, insulation and weld schedule.'
 if(id==='PTB')return 'Confirm the member, pipe stress check, weld and height-dependent rating.'
 if(id==='TB8')return 'TB7 includes two batten plates. Confirm the spare plate code and quantity before separate insertion.'
 if(id.startsWith('STRUT-'))return 'Special strut clamp. Supply a signed load direction, pin and capacity schedule.'
 if(id.startsWith('SLIDE-'))return 'A separate temperature, pressure and travel chart is required for this sliding material.'
 if(['ANCHOR','HST','HVA','HUC','HSL-TZ'].includes(id))return 'Current anchor approval and a project concrete, embedment and load check are required.'
 return 'PHS confirmation is required before automatic selection.'
}
export function profile(id:string,v?:string){
 const variants=optionsFor(id),variant=v||variants[0]
 const records=byId.get(id==='PCS'?variant:id)?.filter(row=>row.v===variant)??[]
 const first=records[0]
 const axes=['Vertical','Axial','Lateral','Transverse'].filter((_,i)=>records.some(r=>[r.cap,r.axial,r.lateral,r.transverse][i]))
 return {variants,variant,first,axes,records}
}
export function resetFigure(id:string,v?:string):Criteria{
 const {first,variant,axes}=profile(id,v)
 return {figure:id,variant:variant||'',forceAxis:axes[0]||'',thread:'',flange:'',height:'',radius:'1.5',spanS:'',lagging:first?.ins?String(first.ins):'0',strutSize:'',eyeLength:''}
}
const fmt=(n:number)=>String(+n.toFixed(4))
export const finite=(s:string,min=0)=>!!s?.trim()&&Number.isFinite(+s)&&+s>=min
export function accessories(s:Criteria,n:number):Match[]{
 const id=s.figure||'',{variant,records,axes}=profile(id,s.variant)
 if(!records.length||!Number.isFinite(n)||n<=0)return []
 const output:Match[]=[]
 const axis=s.forceAxis||axes[0]
 if(axes.length&&!axes.includes(axis))return []
 for(const r of records){
  const cap=axis==='Transverse'?r.transverse:axis==='Lateral'?r.lateral:axis==='Axial'?r.axial:r.cap
  if(!r.fit&&(!cap||n>cap*1000+1e-8))continue
  if(r.nb&&r.nb!==+s.nb)continue
  if(r.r&&s.thread&&r.r!==+s.thread)continue
  if(r.fit&&r.r&&!s.thread)continue
  if(r.flange&&(!finite(s.flange,63)||+s.flange>r.flange))continue
  if(r.height&&r.height!==+s.height)continue
  if(r.adjust&&(!finite(s.height,r.adjust[0])||+s.height>r.adjust[1]))continue
  if(r.lag!=null&&(!finite(s.lagging)||+s.lagging>r.lag))continue
  if(r.ins&&r.ins!==+s.lagging)continue
  if(r.temp&&(!finite(s.temp)||+s.temp>r.temp))continue
  if(['PA8','PA11','PA13','PA15','PA16-STRAP','PA17','PA18','PA20','PA21'].includes(id)&&(!finite(s.temp,0)||+s.temp>350))continue
  if(r.pin&&s.strutSize!=='RS-'+r.code.split('-')[1])continue
  const box=[...r.box],details:string[]=[]
  let code=r.code
  if(r.refs){
   const col=+s.spanS/250-1
   if(!Number.isInteger(col)||col<0||col>11)continue
   const ref=r.refs[col],dims=(data.depth as Record<string,Record<string,number>>)[r.id]
   if(!dims[ref])continue
   code+=' · '+ref+' · S'+s.spanS
   box[0]=+s.spanS;box[1]=dims[ref]
   details.push('Section '+ref+' · nominal depth '+box[1]+' mm · spacing '+s.spanS+' mm',id==='TB7'?'Two battens included in assembly. Confirm channel and washer details.':'Verify end reactions, flange and connection holes.')
  }
  if(r.radii){
   const b=r.radii[[1.5,3,5].indexOf(+s.radius)]
   if(!b||b<0)continue
   box[1]=b;code+=' · R'+s.radius+'D'
   details.push('B '+b+' mm · pipe lug, not Type 5 strap')
  }
  if(['RA17','RA18','RA17A','RA18A','RA19','RA1'].includes(variant)){
   if(!finite(s.eyeLength,1)||+s.eyeLength<=Math.max(...box)||+s.eyeLength>1e7)continue
   box[1]=+s.eyeLength;code+=' · L'+fmt(box[1])
   details.push('Requested overall length '+fmt(box[1])+' mm · verify thread and take-out')
  }
  if(r.adjust||r.height){box[1]=+s.height;if(r.adjust)code+=' · H'+fmt(box[1]);details.push('Setting '+s.height+' mm')}
  if(r.flange){box[0]=+s.flange;details.push('Flange '+s.flange+' mm · confirm section and rating basis per clamp or pair')}
  if(r.r)details.push((r.pin?'Pin ':'Connection ')+'M'+r.r+' · confirm hand, engagement and fit')
  if(r.pin)details.push('Matched to '+s.strutSize+' · pin Ø'+r.pin+' mm')
  if(r.nb)details.push('DN '+r.nb+(r.od?' · pipe OD '+r.od+' mm':'')+(r.ins?' · nominal insulation '+r.ins+' mm':''))
  const values=(schedule as Record<string,(string|number)[]>)[r.code]
  if(Object.hasOwn(blocked,r.code))details.push('Connection on hold · '+(blocked as Record<string,string>)[r.code])
  if(r.nb&&pipeBasisNote(r.id,r.nb))details.push(pipeBasisNote(r.id,r.nb))
  if(values&&r.ins)details.push('Installed insulation '+values[4]+' mm · saddle A '+values[1]+' mm · confirm roller and axial length')
  if(values&&/^PR[14]$/.test(r.id))details.push('Roll axis drop '+values[r.id==='PR1'?1:4]+' mm · shaft Ø'+values[3]+' mm')
  if(r.style)details.push(r.style+' · '+r.temp+' °C maximum · confirm lagging, revision and guide loads')
  if(r.lag!=null)details.push('Maximum insulation '+r.lag+' mm')
  if(r.fit)details.unshift('Dimension lookup only. No strength or capacity check.')
  else details.unshift(fmt(cap!)+' kN table limit'+(axes.length>1||axis==='Transverse'?' · '+axis.toLowerCase()+' only':'')+' · '+fmt(n/1000)+' kN required')
  output.push({id:r.id,code,box,thread:r.r,book:r.id==='RWC'?'R':r.p>=120?'B':'A',page:r.p,details,review:true,
   note:(r.fit?'Fit only. Capacity on hold. ':'Preliminary table check only. ')+(r.id==='PS'||r.id==='PS4'?'Confirm load direction and base dimensions across editions. ':'')+'Check service, grades, combined loads and connections. Schematic geometry.',fit:r.fit})
 }
 return output
}
export function cryoRows(s:Criteria,n:number){
 const table=(data.cryo as Record<string,number[][]>)[String(cryoKey(+s.nb))]
 const row=table?.[[160,240,320].indexOf(+s.density)]
 return (row??[]).map((cap,i)=>({cap,length:[150,300,450,600][i]})).filter(x=>x.cap*1000>=n&&(!s.cradle||+s.cradle===x.length))
}
export const additionalClamps=data.pa7
export function boxFor(m:Match,s:Criteria):number[]|undefined{
 if(m.box)return m.box
 const spring=(data.spring as Record<string,number[]>)[m.code]
 if(spring&&Array.isArray(spring))return spring
 if(m.id==='SL07'||m.id==='SL07DS'){
  const i=[250,500,1000,2000,4000,8000,16000,32000,64000].indexOf(+m.code.split('-')[1].split(' ')[0])
  if(i<0)return
  const sealed=m.id==='SL07DS',lower=(sealed?[60,75,90,120,145,200,260,330,430]:[40,55,70,100,125,180,230,300,400])[i]
  const upper=[65,75,85,105,125,165,205,275,375][i]+(sealed?i<6?20:30:0)
  const side=(x:string)=>Math.max(lower,upper+25*Math.max(0,Math.ceil(+x/12.5)-1))
  return [side(s.move),[15,21,25,29,35,45,55,55,55][i],side(s.other)]
 }
}
