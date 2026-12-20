import {boxFor,cryoRows,lookup} from './accessories.ts'
import {products,product} from './catalog.ts'
import {select,defaults,loadN,rodFor,springRow,type Match,type Criteria} from './selection.ts'
import tables from './tables.json' with {type:'json'}
import type {DemoPart} from './Viewer'
import type {Training} from './training.ts'
export type Part=DemoPart&{training?:Training,uid?:string,label:string,price:number,material?:string,thread?:number}
export type Mark={kind:'Line'|'Dimension'|'Note',x:number,y:number,u:number,v:number,text:string}
export type Adjustment={mass?:number,qty?:number,material?:string,price?:number,name?:string}
export type Extra={mass?:number,code:string,name:string,qty:number,material:string,price:number}
export type SheetData={approver?:string,requirements?:string,executionPlan?:string,uid?:string,wkid?:number,datum?:string,stage?:string,discipline?:string,frame?:'PHS'|'Client'|'Compact',company?:string,drawn?:string,checked?:string,issue?:string,drawing?:string,revision?:string,east?:number,north?:number,elevation?:number,template?:'Single'|'Trapeze'|'Rigid rod',spacing?:number,adjustments?:Record<string,Adjustment>,extras?:Extra[],marks?:Mark[]}
export type Design=SheetData&{title:string,client:string,system:string,tag:string,grid:string,orientation:string,notes:string,od:number,insulation:number,span:number,offset:number,hydro:number,mode:number,s:Criteria,custom:Part[],prices:Record<string,number>,source?:Match}
export const nominal:Record<string,number>={'15':21.3,'20':26.7,'25':33.4,'32':42.2,'40':48.3,'50':60.3,'65':73,'80':88.9,'100':114.3,'125':141.3,'150':168.3,'200':219.1,'250':273,'300':323.9,'350':355.6,'400':406.4,'450':457.2,'500':508,'550':558.8,'600':609.6}
export function part(id:string,y:number,width:number,height:number,depth:number,x=0,label?:string):Part{
 return {id,label:label??product(id)?.code??id,x,y,z:0,angle:0,width,height,depth,price:0}
}
export function makeDesign():Design{
 return {title:'Support layout',client:'',system:'',tag:'PH-001',grid:'',orientation:'0',notes:'',od:114.3,insulation:0,span:1200,offset:0,hydro:0,mode:0,s:{...defaults,nb:'100',load:'5',move:'15',temp:'100',length:'2000'},prices:{},custom:[]}
}
// Resolve legacy chart citations in memory. Retain the original code for a blocked selection.
export function refreshSelection(d:Design):Design{
 const saved=d.source
 if(d.mode!==0||!saved||!saved.code.startsWith('VS'))return d
 const current=select(0,d.s).find(m=>m.code===saved.code&&m.id===saved.id)
 if(current)return {...d,source:current}
 const row=springRow(saved.code)
 return {...d,source:{...saved,book:'B',page:row?.page??10,details:[],review:true,
  note:row?.hold||'Saved spring does not match the current load case. Select again.'}}
}
export function arrangement(d:Design){
 const p:Part[]=[],warnings:string[]=[]
 const {s,mode,span,offset,od}=d
 const rigid=d.template==='Rigid rod'&&mode===0
 const n=loadN(s),options=rigid?select(7,{...s,rod:'RA2'}):select(mode,s)
 const saved=!rigid&&d.source
 const found=saved&&options.find(a=>a.code===saved.code&&a.id===saved.id)
 const blocked=saved&&mode===0&&saved.code.startsWith('VS')&&!found
 const candidate=blocked?refreshSelection(d).source:found||options[0]
 const match=candidate?.id==='HS'||(mode===10&&saved&&!found)?undefined:candidate
 const id=match?.id||['VS','H1','RS','PA2','RY3','SL07','CGS-A','RA2','SWB','HS',s.figure||'UA1'][mode]
 const dims=(tables.dims as Record<string,number[]>)[match?.code.split('-').slice(0,2).join('-')??'']
 const suspended=rigid||mode<=1&&['VS','VSH','H1','V1'].includes(id)&&!(id==='VSH'&&s.type==='F')
 if(!match)warnings.push('No indexed match. The assembly is an unsized concept.')
 if(match?.review)warnings.push(match.note)
 if(d.hydro>0&&d.hydro*1000>n)warnings.push('Hydrotest load exceeds operating load. Verify stops, load path and test rating separately.')
 const dimsBox=match&&boxFor(match,s)
 if(mode===10||mode===6||mode===9||mode===5||!match&&!rigid){
  if(!match){
   warnings.push('Selection on hold. No rated component was inserted. Check the table and required inputs.')
   p.push(part('plate',0,100,10,100,0,'On hold · '+id+' · unsized'))
  }else{
   const cradle=mode===6?cryoRows(s,n)[0]:undefined
   const visual=od+2*(+s.insulation||0)
   const [w,h,z]=dimsBox??[visual,visual,cradle?.length??100]
   const label=cradle?match.code+' · DN'+s.nb+' · '+s.density+' kg/m³ · '+s.insulation+' mm · L'+cradle.length:match.code
   p.push({...part(id,0,w,h,z,0,label),thread:match.thread})
   if(mode===5)warnings.push('Slide bearing envelope uses the larger plate on each axis. Confirm backing, welds and travel.')
  }
 }else if(suspended){
  const h=rigid?70:dimsBox?dimsBox[1]:dims?dims[3]:id==='V1'?465:335,w=dimsBox?dimsBox[0]:dims?dims[1]:id==='V1'?325:610
  const size=Math.max(40,od)
  const ch=1.62*size+2*d.insulation
  const twin=d.template==='Trapeze'
  const spacing=d.spacing??900
  const rodLen=span-h-(twin?-od/2-d.insulation:ch/2)
  if(twin){
   warnings.push('Input loads apply to each hanger. Verify load distribution, spreader bending, steel and hanger clearances.')
   if(spacing<=Math.max(w,od+2*d.insulation))warnings.push('Hanger spacing is too small for the support or pipe envelope.')
  }
  const angle=Math.atan2(offset,Math.max(rodLen,1))
  const lineLength=Math.hypot(offset,Math.max(rodLen,1))
  const spec=springRow(match?.code||'')
  const preset=spec?.rate?n+(s.direction==='Up'?1:-1)*spec.rate*Number(s.move):Number(match?.details.find(t=>t.includes('cold load'))?.split(' ')[0].replaceAll(',','')??0)
  const allowance=Number(s.fittingReserve||0)
  const required=Number.isFinite(allowance)&&allowance>=0&&allowance<=100?Math.max(n,preset)*(1+allowance/100):Infinity
  if(allowance)warnings.push('Rod and clamp screen at '+Number(required.toFixed(2))+' N per hanger. Verify connections independently.')
  const rod=blocked?undefined:spec?.thread?tables.rods.find(([r,cap])=>r===spec.thread&&cap*1000>=required)?.[0]:rodFor(required)
  const clamp=d.insulation||+s.temp>350?'PA3':'PA2'
  const attachment=select(3,{...s,clamp,unit:'N',load:String(required)}).find(x=>{
   const limits=x.details[2].match(/\d+/g)?.map(Number)
   return !!rod&&!!limits&&rod>=limits[0]&&rod<=limits[1]&&Math.abs(parseFloat(x.details[0])-od)<.1
  })
  if(!attachment&&!twin)warnings.push('Check clamp capacity, OD and rod compatibility. No automatic clamp match.')
  if(!rod&&!blocked)warnings.push(spec?.thread?'No indexed hanger rod meets the M'+spec.thread+' thread and load.':'Load exceeds the indexed hanger rod table.')
  if(rodLen<=0)warnings.push('Insufficient assembly length for the illustrated support and clamp.')
  if(Math.abs(angle)*180/Math.PI>4)warnings.push('Rod angulation '+(Math.abs(angle)*180/Math.PI).toFixed(2)+'° exceeds 4°.')
  p.push(part('beam',-30,Math.max(w*1.55,610)+(twin?spacing:0),60,160,0,'Structural steel'))
  for(const x of twin?[-spacing/2,spacing/2]:[0]){
   p.push(rigid?part('UA1',h/2,80,h,55,x,'UA1 · verify lug'):{...part(id,h/2,w,h,dimsBox?.[2]??dims?.[2]??250,x,match?.code??'Unsized'),thread:rod})
   p.push({...part('rod',h+Math.max(rodLen,1)/2,rod??20,lineLength,rod??20,x+offset/2,rod?'RA2M'+String(rod).padStart(2,'0'):'Rod · check size'),thread:rod,angle:angle*180/Math.PI})
  }
  if(twin)p.push(part('TB6',span+od/2+d.insulation+50,spacing+120,100,120,offset,'TB6 · check section'))
  else p.push({...part(clamp,span-od*.10,size+32,ch,Math.max(30,size*.28),offset,attachment?.code??clamp+' · check size'),thread:rod})
  p.push(part('pipe',span,od,od,Math.max(600,od*3),offset,'Pipe OD '+od))
  if(d.insulation)warnings.push(d.custom.some(p=>p.id==='demo-insulation')
   ?'Demo insulation stops at bare seats. Verify cutbacks, stand-off and thermal bridging before issue.'
   :'Insulation is included in clearance only. Verify the stand-off dimension and thermal bridge.')
 }else if(mode===2){
  const l=Math.max(1,+s.length||1000)
  const r=tables.struts.find(row=>row[0]===match?.code)
  const h=Number(r?.[2]??65)*1.6
  const end=r&&lookup('RWC-'+String(r[0]).split('-')[1])
  p.push(part(id,0,l,h,h,0,match?.code??'Unsized'))
  if(!end)warnings.push('Clevis kit on hold. Confirm pin, end rating and adjustment for this short strut.')
  if(end)for(const side of [-1,1])p.push({...part('RWC',0,end?.box[0]??h*1.1,end?.box[1]??h*1.2,end?.box[2]??h,side*l/2,r?'RWC-'+String(r[0]).split('-')[1]+' · Ø'+r[1]:'RWC · verify pin'),angle:side*90})
 }else{
  const w=dimsBox?dimsBox[0]:mode===7?Number(match?.code.split('M')[1]||20):Math.max(120,od*1.6)
  const h=dimsBox?dimsBox[1]:mode===7?span:mode===8?w*.24:w*1.15
  p.push({...part(id,0,w,h,dimsBox?dimsBox[2]:mode===7?w:w*.77,0,match?.code??'Unsized'),thread:mode===7&&match?w:undefined})
  if(id==='VSF'||id==='VSH'&&s.type==='F')p.push(part('pipe',-h/2-od/2,od,od,od*4,0,'Pipe OD '+od))
 }
 return {parts:p,warnings,match}
}
export function bounds(parts:Part[]){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
 for(const p of parts){
  const a=p.angle*Math.PI/180,s=Math.abs(Math.sin(a)),c=Math.abs(Math.cos(a))
  const hw=(p.width*c+p.height*s)/2,hh=(p.height*c+p.width*s)/2
  left=Math.min(left,p.x-hw);right=Math.max(right,p.x+hw);top=Math.min(top,p.y-hh);bottom=Math.max(bottom,p.y+hh)
 }
 const margin=Math.max(18,(bottom-top)*.15,(right-left)*.13)
 return {left,top,right,bottom,margin}
}
export function linework(p:Part){
 const lines:number[][]=[]
 const w=p.width/2,h=p.height/2,a=-p.angle*Math.PI/180
 function pt(x:number,y:number){return [p.x+Math.cos(a)*x-Math.sin(a)*y,p.y+Math.cos(a)*y+Math.sin(a)*x]}
 function line(x:number,y:number,u:number,v:number){lines.push([...pt(x,y),...pt(u,v)])}
 function rect(x:number,y:number,u:number,v:number){line(x,y,u,y);line(u,y,u,v);line(u,v,x,v);line(x,v,x,y)}
 function ring(x:number,y:number,r:number){for(let i=0;i<48;i++){const t=i*Math.PI/24,b=(i+1)*Math.PI/24;line(x+Math.cos(t)*r,y+Math.sin(t)*r,x+Math.cos(b)*r,y+Math.sin(b)*r)}}
 if(p.id==='pipe'&&p.label.startsWith('PHS riser DN')){rect(-w,-h,w,h);line(0,-h,0,h)}
 else if(p.id==='pipe'){ring(0,0,w);ring(0,0,w*.925);line(-w*1.35,0,w*1.35,0);line(0,-w*1.35,0,w*1.35)}
 else if(['beam','channel','brace','column','angle','plate','TB6','TB7'].includes(p.id)){
  rect(-w,-h,w,h)
  if(p.id==='column'){line(-.77*w,-h,-.77*w,h);line(.77*w,-h,.77*w,h)}
  else if(p.id!=='plate'){line(-w,-.75*h,w,-.75*h);if(p.id!=='angle')line(-w,.75*h,w,.75*h)}
 }else if(p.id.startsWith('RA')||p.id==='rod'){
  if(['RA1','RA13','RA15','RA16','RA17','RA19'].includes(p.id)){const r=Math.min(w,h*.48);ring(0,-h+r,r);ring(0,-h+r,.55*r);rect(-w*.32,-h+2*r,w*.32,h)}
  else{rect(-w,-h,w,h);line(-.65*w,-h,-.65*w,h);line(.65*w,-h,.65*w,h)
   if(p.id==='RA8')rect(-.48*w,-.6*h,.48*w,.6*h)}
 }else if(p.id.startsWith('UA')||p.id==='RWC'||p.id==='LUG'){
  rect(-w,-h,w,-.71*h);rect(-w*.54,-.71*h,w*.54,.8*h);ring(0,.25*h,Math.min(w,h)*.32)
 }else if(p.id.startsWith('CGS-')||p.id==='TR'){
  rect(-w,h*.65,w,h);ring(0,-.15*h,Math.min(w,.82*h));ring(0,-.15*h,Math.min(w,.82*h)*.68)
 }else if(p.id.startsWith('PR')||p.id==='PBL'||p.id==='PTB'||p.id==='PA21'){
  rect(-w,h*.7,w,h);rect(-w*.4,0,w*.4,h*.7);ring(0,-h*.38,Math.min(w,h)*.55)
 }else if(/^(PA|RY|RP|PCS|PS)/.test(p.id)){ring(0,h*.13,w*.83);ring(0,h*.13,w*.92);rect(-w*.15,-h,w*.15,-w*.84+h*.13);line(-w*.35,-h*.89,w*.35,-h*.89)}
 else if(['RS','RSA','HS','SWB'].includes(p.id)){
  rect(-w*.77,-h*.65,w*.77,h*.65)
  for(const sign of [-1,1]){ring(sign*(w-h),0,h);ring(sign*(w-h),0,h*.48);line(sign*w*.77,0,sign*(w-2*h),0)}
 }else{
  rect(-w,-h,w,h)
  if(['VS','VSF','VSH','V1','H1','HFMT'].includes(p.id)){
   for(const i of [-1,1])line(i*.76*w,-h,i*.76*w,h)
   for(let i=0;i<8;i++)line(-.72*w,-h*.83+i*h*.212,.72*w,-h*.72+i*h*.212)
   line(0,-h,0,h)
  }else if(p.id==='beam'||p.id.startsWith('SL07')){
   for(const i of [-1,1])line(-w,i*h*.62,w,i*h*.62)
  }else if(p.id!=='rod'&&p.id!=='envelope'){
   line(-w,-h,w,h);line(w,-h,-w,h)
  }
 }
 return lines
}
export function dxf(parts:Part[],d:Design){
 const lines=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES']
 const safe=(s:string)=>s.replace(/[^ -~]/g,' ').slice(0,220)
 const {left,top,margin}=bounds(parts),size=margin/6
 function text(x:number,y:number,t:string){lines.push('0','TEXT','8','LABELS','10',String(x),'20',String(-y),'30','0','40',String(size),'1',safe(t))}
 for(const p of parts){
  for(const [x,y,u,v] of linework(p))lines.push('0','LINE','8',p.id,'10',String(x),'20',String(-y),'30','0','11',String(u),'21',String(-v),'31','0')
  text(p.x+p.width/2+size,p.y,p.label)
 }
 text(left,top-margin,d.title+' | '+d.tag+' | PHS SCHEMATIC ONLY - NOT FOR FABRICATION | mm')
 text(left,top-margin*.65,d.client+' / '+d.system+' / grid '+d.grid+' / '+d.s.load+' '+d.s.unit+' / '+d.s.move+' mm')
 lines.push('0','ENDSEC','0','EOF')
 return lines.join('\r\n')+'\r\n'
}
export function bom(parts:Part[]){
 const grouped=new Map<string,{label:string,id:string,count:number,dimensions:string,name:string}>()
 for(const p of parts){
  const dimensions=[p.width,p.height,p.depth].map(x=>Math.round(x*10)/10).join(' × '),key=[p.id,p.label,dimensions].join('/')
  const row=grouped.get(key)??{label:p.label,id:p.id,count:0,dimensions,name:product(p.id)?.name??p.id}
  row.count++;grouped.set(key,row)
 }
 return [...grouped.values()]
}
export function csv(parts:Part[],d:Design){
 const rows=[['Project','Tag','Part','Description','Qty','Envelope W x H x D mm','Unit price','Total'],...bom(parts).map(r=>[d.title,d.tag,r.label,r.name,r.count,r.dimensions,d.prices[r.label]??'',d.prices[r.label]!=null?r.count*d.prices[r.label]:''])]
 return '\ufeff'+rows.map(row=>row.map(c=>'"'+String(c).replace(/^(\s*[=+\-@])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n')
}
