import {type Design,type Part,part,bounds,linework} from './drawing.ts'
import {product} from './catalog.ts'
import {checkCases} from './engineering.ts'
import {governingLoad,rodSize} from './cadReview.ts'
import {linkedFigure,canSize,holdReason,resetFigure,boxFor,cryoRows} from './accessories.ts'
import {listedAttachment} from './provenance.ts'
import {select,rodFor,springRow} from './selection.ts'
import tables from './tables.json' with {type:'json'}
import {steel,components,checks,bill} from './materials.ts'

export const directions=['Below','Above','Right','Left','In front','Behind']
export function joint(p:Part,sign:number,axis:'y'|'x'){
 const a=p.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 return axis==='y'?{x:p.x+sign*s*p.height/2,y:p.y+sign*c*p.height/2}:{x:p.x+sign*c*p.width/2,y:p.y-sign*s*p.width/2}
}
export function connect(base:Part,next:Part,dir:string){
 const positive=['Below','Right','In front'].includes(dir)?1:-1
 if(['Behind','In front'].includes(dir))return {...next,x:base.x,y:base.y,z:base.z+positive*(base.depth+next.depth)/2}
 const axis=dir==='Below'||dir==='Above'?'y':'x'
 const a=joint(base,positive,axis),b=joint(next,-positive,axis)
 return {...next,x:next.x+a.x-b.x,y:next.y+a.y-b.y,z:base.z}
}
export function snapTo(parts:Part[],index:number,x:number,y:number){
 const a=parts[index]
 let best=12,ret={x:Math.round(x/5)*5,y:Math.round(y/5)*5}
 for(const [j,b] of parts.entries())if(j!==index&&Math.abs(b.z-a.z)<.001){
  for(const dir of directions.slice(0,4)){
   const q=connect(b,a,dir),dist=Math.hypot(q.x-x,q.y-y)
   if(dist<best){ret={x:q.x,y:q.y};best=dist}
  }
  if(best===12&&Math.abs(b.x-x)<6)ret.x=b.x
 }
 return ret
}
export function suggested(id:string,active:Part,d:Design,inputs:Record<string,string>={}){
 const unavailable=(info:string)=>({value:part(id,0,150,150,100,0,id+' · unsized'),info,blocked:true})
 const od=d.od,prod=product(id),s={...d.s}
 const sourceSpring=['VS','VSF','VSH'].includes(active.id)?springRow(active.label):undefined
 const inheritedSize=sourceSpring?.thread||active.thread||Number(active.label.match(/M(\d+)/)?.[1])
 const context=d.custom.length?d.custom:[active]
 const required=governingLoad(d,context.includes(active)?context:[...context,active])
 const mismatch=rodSize(active)&&rodSize(active)!==active.thread&&active.thread!==undefined||sourceSpring?.thread&&active.thread&&sourceSpring.thread!==active.thread
 const candidate=inheritedSize||rodFor(required)
 const capacity=tables.rods.find(([r])=>r===candidate)?.[1]
 const thread=mismatch||!(required>0)||sourceSpring?.hold||!capacity||capacity*1000<required?undefined:candidate
 const inherited=!!(sourceSpring?.thread||active.thread||active.label.match(/M(\d+)/))
 if(prod&&!canSize(id))return unavailable(holdReason(id))
 if(linkedFigure(id)){
  const form:Record<string,string>={...s,...resetFigure(id),lagging:String(d.insulation),...(s.figure===id&&d.mode===10?s:{}),...inputs,figure:id,load:String(required),unit:'N'}
  if(active.id==='RS'&&id==='RWC')form.strutSize=active.label
  const fitting=/^(RA|UA|TB)/.test(id)
  if(fitting&&(mismatch||sourceSpring?.hold||inherited&&!thread))return unavailable('Check the active thread and governing load. No compatible rated connection.')
  if(fitting&&inheritedSize){
   if(form.thread&&+form.thread!==inheritedSize)return unavailable('The requested thread does not match the active component.')
   form.thread=String(inheritedSize)
  }
  if(id==='RA4'&&!form.thread)return unavailable('Select an explicit thread or an active threaded component. Capacity requires review.')
  const m=select(10,form).find(x=>x.id===id||id==='PCS')
  if(!m||!m.box)return unavailable('No eligible table row. Check load, size, direction and the required inputs.')
  const [w,h,z]=m.box
  return {value:{...part(m.id,0,w,h,z,0,m.code),thread:m.thread},info:[...m.details,m.note].join(' · '),blocked:false}
 }
 const sizes:Record<string,number[]>={pipe:[od,od,Math.max(500,od*4)],rod:[thread||20,350,thread||20],plate:[220,16,150],beam:[900,105,100],channel:[750,100,50],column:[100,1000,100],brace:[680,75,60],angle:[600,60,60]}
 let [w,h,depth]=sizes[id]||[150,150,100],label=steel[id]||prod?.id||id,info='Set the envelope dimensions and verify connections.'
 if(id.startsWith('RA')||id.startsWith('UA')||id==='rod'){
  if(thread&&(!/^UA[1-5]$/.test(id)||listedAttachment(id,id+'M'+String(thread).padStart(2,'0')))&&!(thread>80&&id.startsWith('RA')&&id!=='RA2')){
   const rod=id==='rod'||id==='RA2',ratio=rod?1:id.startsWith('UA')?6:2.2
   w=depth=thread*ratio;h=rod?350:thread*(id==='RA8'?12:3.2)
   label=(id==='rod'?'RA2':id)+'M'+String(thread).padStart(2,'0')
   info='M'+thread+(inherited?' from the active component.':' from the load chart.')+' Confirm fitting availability and engagement.'
  }else{label=id+' · unsized';info='Check connection size, catalogue limits and load with PHS.'}
 }else if(id==='RWC'&&active.id==='RS'){
  const row=tables.struts.find(r=>r[0]===active.label)
  if(row){label='RWC-'+String(row[0]).split('-')[1];w=h=depth=Number(row[1])*4;info='Matched to '+row[0]+'. Verify the Ø'+row[1]+' mm connection pin.'}
 }else if(prod&&prod.mode>=0){
  s.clamp=id;s.strutClamp=id
  if([3,4,5,6,7].includes(prod.mode)){s.load=String(required);s.unit='N'}
  if(prod.mode===0){s.series=id==='VSH'?'High load':'Standard';s.type=id==='VSF'?'F':s.type==='F'?'A':s.type}
  if(prod.mode===1)s.layout=id==='V1'?'Vertical':'Horizontal'
  if(prod.mode===5)s.dust=id==='SL07DS'?'Yes':'No'
  if(prod.mode===6){s.lift=['CGS-B','CGS-D'].includes(id)?'Yes':'No';s.guide=['CGS-C','CGS-D'].includes(id)?'Yes':'No'}
  const m=select(prod.mode,s).find(m=>{
   if(prod.mode===4&&Math.abs(parseFloat(m.details[0])-od)>=.1)return false
   if(m.id!==id)return false
   if(prod.mode===0&&inheritedSize&&springRow(m.code)?.thread&&springRow(m.code)?.thread!==inheritedSize)return false
   if(prod.mode===3&&id!=='PA10'){
    if(id==='PA2'&&d.insulation>0)return false
    const limits=m.details[2]?.match(/\d+/g)?.map(Number)
    return Math.abs(parseFloat(m.details[0])-od)<.1&&!!thread&&!!limits&&thread>=limits[0]&&thread<=limits[1]
   }
   return true
  })
  if(m){
   label=m.code;info=m.details[0]+'. '+m.note
   if(prod.mode===0){const row=(tables.dims as Record<string,number[]>)[label.split('-').slice(0,2).join('-')];if(row){w=row[1];depth=row[2];h=row[3]}}
   if(prod.mode===2){w=+s.length;h=depth=Number(tables.struts.find(r=>r[0]===label)?.[2]||55)*1.6}
   const envelope=boxFor(m,s)
   if(envelope)[w,h,depth]=envelope
   if(prod.mode===6){
    const bearing=cryoRows(s,required)[0]
    if(!bearing)return unavailable('No bearing row for this case.')
    w=h=od+2*Number(s.insulation);depth=bearing.length
    label=m.code+' · DN'+s.nb+' · '+s.density+' kg/m³ · '+s.insulation+' mm · L'+depth
   }
   if([3,4].includes(prod.mode)){w=od+32;h=1.62*od+2*d.insulation;depth=Math.max(30,od*.28)}
  }else{label=id+' · unsized';info='No automatic match for this component and load case. Verify the catalog before use.'}
 }
 const value={...part(id,0,w,h,depth,0,label),angle:id==='brace'?45:0,thread:prod?.mode===0?springRow(label)?.thread:id==='rod'||id.startsWith('RA')||id.startsWith('UA')||prod?.mode===3?thread:undefined}
 return {value,info,blocked:label.includes('unsized')}
}
import template from './dxf-template.json' with {type:'json'}
export type CadEntity={layer:string,x:number,y:number}&({type:'LINE',u:number,v:number}|{type:'TEXT',s:string,h:number})
export function geometry(d:Design,frame=true){
 const parts=components(d),rows=bill(d,parts)
 const out:CadEntity[]=[]
 const line=(layer:string,x:number,y:number,u:number,v:number)=>out.push({type:'LINE',layer,x,y:-y,u,v:-v})
 const text=(layer:string,x:number,y:number,s:string,h:number)=>{if(s.trim())out.push({type:'TEXT',layer,x,y:-y,s,h})}
 const {left,right,top,bottom}=bounds(parts),scale=Math.max(1,Math.ceil(Math.max((right-left)/100,(bottom-top)/155,rows.length/20))),u=scale
 // Keep the clamp and pipe callouts distinct, even if their centres coincide.
 const order=parts.map((p,i)=>({i,y:p.y})).sort((a,b)=>a.y-b.y)
 const gap=Math.min(4.5,151/parts.length)*u
 let edge=top-3*u
 for(const tag of order){tag.y=Math.max(edge,tag.y);edge=tag.y+gap}
 edge=top+151*u
 for(let j=order.length-1;j>=0;j--){order[j].y=Math.min(order[j].y,edge);edge=order[j].y-gap}
 const labels=order.sort((a,b)=>a.i-b.i)
 const height=2.4*u,x=left-21*u,y=top-16*u
 parts.forEach((p,i)=>{
  linework(p).forEach(([j,k,l,m])=>line(p.id,j,k,l,m))
  const n=rows.find(r=>r.refs.includes(i))!.idx
  const pos=labels[i].y,h=Math.min(height,gap*.67),code='['+n+'] '+p.label
  const anchor=bounds([p]).right
  const labelX=right+6*u
  line('LEADERS',anchor,p.y,labelX-u,pos-h*.45)
  text('ITEMS',labelX,pos,code,frame?Math.min(h,63*u/code.length):h)
 })
 for(const m of d.marks||[]){
  if(m.kind!=='Note')line('MARKUP',m.x,m.y,m.u,m.v)
  if(m.text||m.kind==='Dimension')text('NOTES',m.x,m.y-height,m.kind==='Dimension'?Math.hypot(m.x-m.u,m.y-m.v).toFixed(2)+' mm':m.text,height)
 }
 if(frame){
  const L=(a:number,b:number,c:number,e:number)=>line('FRAME',x+a*u,y+b*u,x+c*u,y+e*u)
  // AutoCAD's default SHX font is wider than the PDF font. Bound every cell separately.
  const T=(a:number,b:number,s:string,h=2.5,limit=a<196?193:a>=275?296:b>=181?271:294)=>
   text('FRAME',x+a*u,y+b*u,s,Math.min(h,(limit-a)/(1.15*Math.max(s.length,1)))*u)
  L(0,0,297,0);L(297,0,297,210);L(297,210,0,210);L(0,210,0,0);L(0,181,297,181);L(196,0,196,210)
  if(d.s.watermark?.trim())text('PHS_WATERMARK',x+38*u,y+88*u,d.s.watermark.trim().slice(0,48),Math.min(10,124/d.s.watermark.length)*u)
  T(4,6,(d.company||'Owner pending')+' / '+d.title,3.4)
  T(4,187,d.client+' / '+d.system+' / '+d.grid+' / '+d.tag)
  T(4,193,'Drawing '+(d.drawing||'pending')+' Rev '+(d.revision||'-')+'   Prepared '+(d.drawn||'-')+'   Checked '+(d.checked||'-')+'   '+(d.issue||''))
  T(4,199,d.s.load+' '+d.s.unit+' / '+d.s.move+' mm / DN '+d.s.nb+' / '+d.s.temp+' deg C / Insulation '+d.insulation+' mm')
  T(4,205,'A4 1:'+scale+'  MODEL 1:1 mm  '+(d.stage||'Work in progress')+'   NOT FOR FABRICATION')
  T(4,176,'Pipe support assembly / Sheet 1 of 1 / Approval person '+(d.approver||'pending')+' / Review copy',2.2)
  T(200,6,'ITEM',2,210);T(212,6,'PART NUMBER',2,253);T(255,6,'QTY',2,264);T(266,6,'GRADE',2)
  const dy=Math.min(5,146/rows.length)
  for(const k of [199,211,254,265,294])L(k,2,k,8+dy*rows.length)
  L(199,2,294,2)
  for(let n=0;n<=rows.length;n++)L(199,8+n*dy,294,8+n*dy)
  rows.forEach((b,i)=>{const j=8+dy*.74+dy*i,r=Math.min(2.3,dy*.72);T(200,j,String(b.idx),r,210);T(212,j,b.label,r,253);T(255,j,String(b.qty),r,264);T(266,j,b.material||'Pending',r)})
  const refs=rows.filter(b=>b.reference?.grade||b.reference?.rate)
  const room=Math.floor((151-dy*rows.length)/4)
  if(refs.length&&room>1){
   T(200,12+dy*rows.length,'PHS REFERENCE ONLY / confirm project grades',1.9)
   refs.slice(0,room-1).forEach((b,i)=>{
    const r=b.reference!
    T(200,16+dy*rows.length+i*4,'['+b.idx+'] '+r.scope+' / '+(r.grade||r.rate+' N/mm')+' / '+(r.rate?'PHS 2020 p. '+r.ratePage:r.source),1.65)
   })
  }
  const a=(Number(d.orientation)||0)*Math.PI/180
  const ax=282+7*Math.sin(a),ay=195-7*Math.cos(a)
  L(282,195,ax,ay)
  for(const offset of [-.46,.46])L(ax,ay,ax-3*Math.sin(a+offset),ay+3*Math.cos(a+offset))
  T(281+10*Math.sin(a),196-10*Math.cos(a),'N')
  T(200,189,'Location '+d.grid);T(200,195,'E '+(d.east??'-')+' N '+(d.north??'-'));T(200,201,'Elevation '+(d.elevation??'-')+' m')
  const notes=[...checkCases(d,parts),...checks(d),d.notes].filter(Boolean).flatMap(s=>s.replace(/\s+/g,' ').match(/.{1,49}(?:\s|$)|.{1,49}/g)||[])
  const start=Math.min(157,17+dy*rows.length+Math.min(refs.length,Math.max(0,room-1))*4)
  const count=Math.floor((179-start)/2.9)
  notes.slice(0,count).forEach((s,i)=>T(200,start+2.9*i,i===count-1&&notes.length>count?'See PDF for all review notes.':s.trim(),1.65))
  line('DIM',left,bottom+4*u,right,bottom+4*u);text('DIM',left,bottom+8*u,(right-left).toFixed(1)+' mm',height)
  line('DIM',left-5*u,top,left-5*u,bottom);text('DIM',left-19*u,(top+bottom)/2,(bottom-top).toFixed(1)+' mm',1.25*u)
 }
 return out
}
export const cadText=(s:string)=>s.replace(/[\r\n\t]/g,' ').replace(/[^\x20-\x7e]/g,c=>'\\U+'+c.charCodeAt(0).toString(16).padStart(4,'0').toUpperCase()).slice(0,250).replace(/\\U\+?[A-F\d]{0,3}$/,'')
export function drawingEntities(d:Design,frame=true){
 const entities=geometry(d,frame),layers=[...new Set(entities.map(e=>e.layer))]
 let minx=Infinity,miny=Infinity,maxx=-Infinity,maxy=-Infinity
 for(const e of entities){
  const end=e.type==='LINE'?e.u:e.x+e.h*.87*e.s.length,top=e.type==='LINE'?e.v:e.y+e.h
  minx=Math.min(minx,e.x,end);maxx=Math.max(maxx,e.x,end)
  miny=Math.min(miny,e.y,top);maxy=Math.max(maxy,e.y,top)
 }
 const hex=(n:number)=>n.toString(16).toUpperCase()
 const fields:Record<string,number|string>={minx,miny,maxx,maxy,cx:(minx+maxx)/2,cy:(miny+maxy)/2,size:Math.max(maxy-miny,(maxx-minx)/1.34,1)*1.18,count:2+layers.length,next:hex(4096+entities.length)}
 const out=template.head.map(v=>v.startsWith('@')?String(fields[v.slice(1)]):v)
 layers.forEach((layer,i)=>out.push(...template.layer.map(v=>v==='@handle'?hex(256+i):v==='PHS_PLACEHOLDER'?layer:v)))
 out.push(...template.tables)
 // R2000 requires both subclass markers and an explicit owner in *Model_Space.
 entities.forEach((e,i)=>{
  out.push('0',e.type,'5',hex(4096+i),'330','17','100','AcDbEntity','8',e.layer,'100',e.type==='LINE'?'AcDbLine':'AcDbText','10',String(e.x),'20',String(e.y),'30','0')
  if(e.type==='LINE')out.push('11',String(e.u),'21',String(e.v),'31','0')
  else out.push('40',String(e.h),'1',cadText(e.s),'100','AcDbText')
 })
 out.push(...template.tail)
 return out.join('\r\n')+'\r\n'
}
