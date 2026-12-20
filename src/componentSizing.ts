import table from './tables.json' with {type:'json'}
import sizes from './sizing.json' with {type:'json'}
import ref from './componentSource.json' with {type:'json'}
import {boreFor,diameters,type Fit} from './demoFit.ts'
import {min,max,rates,springHold,travel} from './selection.ts'
import type {Row} from './accessories.ts'
import type {Conditions,Decision,Candidate} from './demoSizing.ts'

// Independent PHS component screens. Pipe geometry supplies context for an
// indirect load path. It cannot establish the rating of the entire assembly.
export const topics={
 VS:'Variable spring · suspension A',VSF:'Variable spring · base F',VSH:'High-load spring · base F',
 H1:'Horizontal constant hanger',V1:'Vertical constant hanger',VU1:'Inverted constant · VU1',VU2:'Inverted constant · VU2',VUB:'Inverted base · VUB',HFMT:'Base-mounted constant · HFMT',
 RS:'Rigid strut',RSA:'Short rigid strut',RWC:'Welding clevis for a strut',SWB:'Sway brace · restraint only',
 SL07:'PTFE slide bearing',SL07DS:'Sealed slide bearing',
 strap:'Welded overstraps',PBL:'Light or heavy pipe base',PA21:'Adjustable pedestal',chair:'Roller chair',LUG:'Elbow lug',
 TB6:'I-beam spreader',TB7:'Twin-channel spreader',
 UA1:'Lug attachment',UA2:'Beam weld attachment',UA3:'Rocking washer attachment',UA4:'Inverted beam attachment',UA5:'Ceiling plate',UA6:'Beam clamp',
 RA1:'Eye rod',RA2:'Hanger or all-thread rod',RA7:'Rod coupling',RA8:'Turnbuckle','RA8-PIPE':'Pipe turnbuckle','RA8-PROFILE':'Profiled turnbuckle',
 RA9:'Spherical washer or cup',RA11:'Dual-faced rocking washer',RA13:'Rod clevis',RA14:'Clevis pin',RA15:'Weldless eye nut or spade end',
 RA16:'Forged eyebolt',RA17:'Bent or welded eye rod · RH',RA17A:'Bent eye rod · LH',RA18A:'Welded eye rod · LH',RA19:'Double bent eye rod'
}
type Item={id:string,key:string,topic:string,variant:string,axis:string,dn:number,od:number,lag:number,low:number,high:number,limit:number,book:string,page:number,box:number[],thread:number,rule:string,args:number[],note:string}
export type Factors={x:number,y:number,thread:number,variant:string,axis:string}
export const partDefaults=(d:string):Factors=>({
 x:d==='VUB'?300:d==='V1'?120:d==='RS'?1000:d==='RSA'?260:d==='RWC'?1:d==='PA21'?1000:d==='LUG'?1.5:d==='UA6'?100:d.startsWith('TB')?1000:d.startsWith('RA')?500:10,
 y:d.startsWith('VS')?25:0,thread:0,variant:['strap','chair','PBL'].includes(d)?'':byTopic(d)[0]?.variant??'',axis:['RS','RSA','RWC','SWB'].includes(d)?'Restraint':'Vertical'
})
export const parts:Item[]=[]
const note='Confirm the mating part, material and installation.'
function add(id:string,key:string,limit:number,page:number,box:number[],opts:Partial<Item>={}){
 const row={id,key,limit,page,box,topic:id,variant:'',axis:'Vertical',book:'A',thread:0,dn:0,od:0,lag:200,low:20,high:20,rule:'basic',args:[],note,...opts}
 if(!Object.hasOwn(topics,row.topic)||!Number.isFinite(limit)||limit<=0||!box.every(v=>v>0&&Number.isFinite(v)))throw Error('Invalid component '+key)
 parts.push(row)
}
const odOf=(dn:number)=>diameters.find(a=>a[0]===dn)?.[1]??0
const loadMap:Record<string,Record<string,number>>=ref.loads
for(const r of [...sizes.rows,...ref.rods] as Row[]){
 const {id,code,p,v,box}=r
 if(id==='RWC'){
  add(id,code,r.cap!,7,box,{rule:'clevis',args:[+code.slice(4)],axis:'Restraint',book:'D',note:'Pin Ø'+r.pin+' mm. Check mating strut reaction and weld.'})
  continue
 }
 if(id==='PA21'){
  add(id,code,r.cap!,p,box,{rule:'height',args:[r.height!],low:-20,high:350,note:'Pedestal rating at the selected height. Verify the top fitting and anchorage separately.'})
  continue
 }
 if(!Object.hasOwn(loadMap,code))continue
 const dn=r.nb??0,od=odOf(dn)
 if(dn&&!od)continue
 for(const [axis,limit] of Object.entries(loadMap[code])){
  const opt:Partial<Item>={axis,variant:v,dn,od,thread:r.r??0,book:p>=120?'B':'A'}
  if(id.startsWith('TB')){
   const depth=(sizes.depth as Record<string,Record<string,number>>)[id]
   for(const [i,s] of [...r.refs!].entries())if(depth[s]){
    const span=(i+1)*250
    add(id,code+' · '+s+' · S'+span,limit,p,[span,depth[s],box[2]],{...opt,rule:'span',args:[span],note:'Section '+s+' · '+depth[s]+' mm nominal depth. Confirm reactions, end connections and rod angle.'})
   }
  }else if(id==='LUG'){
   for(const [i,d] of r.radii!.entries())if(d>0){
    const radius=[1.5,3,5][i]
    add(id,code+' · R'+radius+'D',limit,p,[box[0],d,box[2]],{...opt,lag:100,rule:'radius',args:[radius],note:'Lug only · B '+d+' mm. Confirm bend, pipe stresses and weld. Straight run shown schematically.'})
   }
  }else if(dn){
   const strap=id.startsWith('PA')
   add(id,code+(strap?' · '+axis:''),limit,p,box,{...opt,lag:0,topic:strap?'strap':id==='PBL'?id:'chair',
    low:strap?-20:20,high:strap?350:20,note:strap?'One load direction only. Check weld, combined actions and pipe wall.':id==='PBL'?'Base only. Verify interface and weld.':'Chair rating only. Check roller profile, supports and travel.'})
  }else{
   const length=['RA1','RA2','RA17','RA17A','RA18A','RA19'].includes(id)
   add(id,code,limit,p,box,{...opt,rule:r.flange?'flange':length?'length':'basic',args:r.flange?[r.flange]:length?[id==='RA2'?0:Math.max(...box)]:[],
    note:r.flange?'Check beam section, flange thickness and paired clamp duty.':length?'Confirm overall length, thread engagement and end take-out.':note})
  }
 }
}
// Working chart rows only. Exclude H3 and restricted VS4/5 sizes before export.
for(const [i,row] of rates.entries())for(const [j,rate] of row.entries()){
 if(springHold(i,j))continue
 const base='VS'+(i+1)+'-'+(j>=29?'H'+(j-28):j+1)
 for(const id of j>=29?['VSH']:['VS','VSF']){
  const code=base+(id==='VS'?'-A':'-F')
  const d=(table.dims as Record<string,number[]>)[base]
  const box=id==='VS'&&d?[d[0],d[4],d[0]]:(sizes.spring as Record<string,number[]>)[code]
  if(box)add(id,code,max[j]/1000,j>=29?22:10,box,{book:'B',rule:'spring',args:[min[j]/1000,rate,travel[i]],note:'Confirm service, clearances and preset with PHS.'})
 }
}
// C pp. 7,12–13. Apply the black/red chart limits and require an available
// installation height in the corresponding PHS PDMS style column.
const frames='AAAABBBCCCDDDDDEEEEFFFFGGGGGG'
const starts=[60,60,60,60,80,80,80,70,70,70,90,100,100,100,100,100,110,110,110,130,130,140,140,140,150,150,150,180,190]
const masks:Record<string,Record<string,number[]>>=ref.masks
for(const id of ['H1','V1','HFMT','VU1','VU2','VUB'])for(let j=0;j<29;j++){
 const code='C'+frames[j]+'-'+(j+1),available=masks[code]?.[id==='VU2'?'VU1':id]
 if(!available)continue
 const end=j<10?120:j<15?160:j<19?240:j<23?300:340
 const chart=Array.from({length:72},(_,i)=>{
  const t=40+i*10
  if(!available.includes(t)||(id==='V1'||id==='VUB'?t<starts[j]:t>end))return 0
  return ((table.constant as Record<number,number[]>)[t]?.[j]||0)/1000
 })
 if(Math.max(...chart)>0)add(id,id+' '+code,Math.max(...chart),j<19?12:13,[240,365,180],{book:'C',rule:'constant',args:chart,note:'Chart size only. Confirm mounting, take-out and setting. Case outline illustrative.'})
}
for(const [code,pin,dia,lo,hi,...loads] of table.struts){
 add('RS',String(code),Math.max(...loads.map(Number)),7,[+dia,+lo,+dia],{axis:'Restraint',book:'D',rule:'strut',args:[+lo,+hi,...loads.map(Number)],note:'Pin Ø'+pin+' mm · verify end reactions, adjustment and alignment.'})
}
const short=[[117,252,292,4.15,21],[128,263,306,9.7,27],[177,312,360,20.8,42],[210,345,402,42.1,48],[242,377,454,62,60],[304,439,520,125,73],[338,473,572,178,89],[421,556,676,250,114],[541,676,830,541,141],[608,743,904,690,168],[645,780,986,890,219],[707,842,1076,1335,219]]
for(const [i,[lo,adj,hi,limit,d]] of short.entries()){
 const maxLength=Math.min(hi,Number(table.struts[i]?.[3]??Infinity)-150-.01)
 if(lo<=maxLength)add('RSA','RSA-'+(i+1),limit,9,[d,adj,d],{book:'D',rule:'short',axis:'Restraint',args:[lo,maxLength,adj],note:'Confirm adjustment at the selected length and both clevises.'})
}
for(const [i,n] of [834,2550,7850,18240,24220,32750,45310,60510].entries()){
 const d=[102,102,152,168,168,219,219,219][i]
 add('SWB','SWB'+(i+1),n/1000,23,[d,[378,380,386,462,505,516,575,640][i],d],{axis:'Restraint',book:'V',rule:'brace',args:[[137,441,1370,2940,3920,5250,7550,10200][i],[9.8,30.4,93.2,219,290,393,540,718][i]],note:'Restraint only. Check stiffness, preload and stress analysis.'})
}
for(const [i,kg] of [250,500,1000,2000,4000,8000,16000,32000,64000].entries())for(const id of ['SL07','SL07DS']){
 if(kg*.4*.00980665>250)continue // The minimum working load exceeds the demo input limit.
 const base=[65,75,85,105,125,165,205,275,375][i]+(id==='SL07DS'?i<6?20:30:0)
 add(id,id+'-'+kg,kg*.00980665,5,[base,[15,21,25,29,35,45,55,55,55][i],base],{low:25,high:25,rule:'slide',book:'L',args:[kg*.4*.00980665],note:'Recommended load band at 25 °C. Verify bearing pressure and backing.'})
}
export const componentTable=()=>parts.map(r=>[r.key,r.id,'item',r.dn,r.od,r.lag,r.low,r.high,r.limit,r.thread,r.rule,...r.box,...r.args].join(',')).join('\n')+'\n'
export const isTopic=(id:string)=>Object.hasOwn(topics,id)
export const byTopic=(id:string)=>parts.filter(r=>r.topic===id)
const round=(n:number)=>Number(n.toFixed(4))
export function screen(p:Item,f:Fit,c:Conditions):Candidate|undefined{
 const {x,y,thread}=c.factors??partDefaults(p.topic),t=c.temp,a=p.args,k=f.load
 if(![x,y,thread].every(v=>Number.isFinite(v)&&v>=0&&v<=10000&&Math.abs(Math.round(v*100)-v*100)<1e-7))return
 if(t<p.low||t>p.high||k<=0||k>p.limit||f.insulation>p.lag||p.od&&p.od!==f.od||thread&&thread!==p.thread)return
 let limit=p.limit,info=''
 switch(p.rule){
  case 'height':case 'span':case 'radius':case 'clevis':if(x!==a[0])return;break
  case 'length':if(x<=a[0])return;info='L '+x+' mm · ';break
  case 'flange':if(x<63||x>a[0])return;info='Flange '+x+' mm · ';break
  case 'spring':{
   const delta=a[1]*x/1000,cold=k+(c.down?-delta:delta)
   if(x>a[2]||y>100||delta>k*y/100+1e-10||cold<a[0]-1e-10||cold>limit+1e-10||k<a[0])return
   info=(c.down?'Down ':'Up ')+x+' mm · '+a[1]+' N/mm · '+round(cold)+' kN cold · '+round(delta*100/k)+'% change. '
   break
  }
  case 'constant':{
   const need=Math.max(0,Math.ceil((x+Math.max(25,x/10))/10)-4)
   if(!(a[need]>=k))return
   let i=need
   while(a[i+1]>=k)i++
   limit=a[i];info=x+' mm movement · '+(40+10*i)+' mm provided. '
   break
  }
  case 'strut':{
   const column=Math.ceil(x/1000)
   if(x<a[0]||x>a[1]||!(a[1+column]>=k))return
   limit=a[1+column];info=x+' mm centres · '+column+' m column. ';break
  }
  case 'short':if(x<a[0]||x>a[1])return;info=x+' mm centres. '+(x<a[2]?'Reduced adjustment. ':'');break
  case 'brace':if(x>70||k*1000<a[0]||a[0]+x*a[1]>limit*1000+1e-8)return;info=x+' mm · '+a[0]+' N preload · '+a[1]+' N/mm. ';break
  case 'slide':{
   if(k<a[0]||Math.max(x,y)>37.5)return
   const side=(m:number)=>p.box[0]+25*Math.max(0,Math.ceil(m/12.5)-1)
   info='Top plate '+side(x)+' × '+side(y)+' mm. ';break
  }
 }
 const note=info+(p.thread?'M'+p.thread+' · ':'')+p.note
 return {id:p.id,key:p.key,dn:boreFor(f.od),od:f.od,page:p.page,step:p.high,high:p.high,low:p.low,caps:[limit],limit,note,book:p.book,axis:p.axis,inputs:[x,y,thread,c.down?1:0]}
}
export function chooseComponent(f:Fit,c:Conditions):Decision{
 const rows=byTopic(c.duty),v=c.factors??partDefaults(c.duty)
 const subset=rows.filter(r=>(!v.variant||v.variant===r.variant)&&v.axis===r.axis)
 const hold=(reason:string):Decision=>({matches:[],reason})
 if(!boreFor(f.od))return hold('Use an exact catalogue pipe OD for the simulated carrier.')
 if(!subset.length)return hold('Select a component and a published load direction.')
 if(!subset.some(p=>p.low<=c.temp&&p.high>=c.temp))return hold('This screen uses '+(subset[0].low===subset[0].high?subset[0].low:subset[0].low+' to '+subset[0].high)+' °C. No rating is available for this service temperature.')
 if(!subset.some(p=>!p.od||p.od===f.od))return hold('No verified component for this exact pipe OD and arrangement.')
 if(!subset.some(p=>f.insulation<=p.lag))return hold('Insulation exceeds the supported limit for this arrangement.')
 const matches=subset.map(p=>screen(p,f,c)).filter((x):x is Candidate=>!!x)
 matches.sort((a,b)=>a.id===b.id&&/^(VS|H1|V1|VU|HFMT)/.test(a.id)?a.key.localeCompare(b.key,'en',{numeric:true}):a.limit-b.limit||a.key.localeCompare(b.key,'en',{numeric:true}))
 if(!matches.length)return hold('No verified row satisfies the requested load and component settings. Check the limits, movement, length or mating size. Conflicting rows are excluded.')
 return {matches:matches.filter((m,i)=>matches.findIndex(r=>r.id===m.id)===i),reason:''}
}
