import {z} from 'zod'
import fields from './returnFields.json' with {type:'json'}
import {pipeBasis} from './steelPipe.ts'
import type {Approval} from './approvedPipe.ts'

export const definitions=fields as {id:string,code:string,start:number,sign:number,sheet:string,fields:[string,string,string,number|null][]}[]
export type Definition=typeof definitions[number]
const text=z.string().trim().max(1200)
export const workbookSchema=z.object({
 file:z.string().trim().min(1).max(200),digest:z.string().regex(/^[a-f0-9]{64}$/),id:z.string().regex(/^[ST]\d\d$/),
 answers:z.array(z.tuple([text,text])).max(24),sign:z.array(text).length(8),
 rows:z.array(z.array(text).length(11)).max(120),
 simulation:z.literal('PHS-DEMO-V1').optional(),
 extra:z.record(z.string().max(24),text)
}).strict()
export type Entry=z.infer<typeof workbookSchema>
export type CaseInfo={code:string,family:string,dn?:number,od?:number,cap?:number}
export const decisionLabels=['Decision','Source file','Revision','Page or detail','Scope and basis','Prepared by','Checked by','Issue date']
export const fieldId=(c:Definition,i:number)=>c.id+'.'+String(i+1).padStart(2,'0')
const mm=(x:number)=>Number.isFinite(x)&&x>=.1&&x<=20000&&Math.abs(x*1000-Math.round(x*1000))<.000001
const value=(x:string)=>/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x)?Number(x):NaN
const valid=(x:string)=>!!x&&!/^(?:pending|tbd|tbc|unknown|as above|[-.?]+|#.*|n\/?a|null|none)$/i.test(x.trim())&&!/^[=+@]/.test(x)
export const directions=['Vertical','Axial','Lateral','Transverse']
export function inputs(d:Definition){
 const data:Record<string,string>={}
 if(d.sheet==='Stands')Object.assign(data,{height:'Installed A (mm)',depth:'Stand D (mm)',shaft:'Shaft diameter (mm)'})
 if(d.id.startsWith('T'))Object.assign(data,{dn:'Nominal bore (DN)',od:'Pipe OD (mm)',width:'Overall width (mm)',depth:'Overall depth (mm)',height:'Overall height (mm)',span:'Required clear pipe length (mm)',axis:'Qualified load direction'})
 if(d.id[0]==='S'||d.code==='STRUT-SS')Object.assign(data,{low:'Minimum service °C',high:'Maximum service °C'})
 Object.assign(data,{limit:'Governing screening limit (kN)',basis:'Drawing detail for these values and limits'})
 return data
}
// Both the designer preview and the server reconstruct geometry from original responses.
// No derived coordinates, role, approval, field names or status flags are accepted from Excel.
export function evaluate(c:CaseInfo,w:Entry):{errors:string[],profile?:Approval}{
 const d=definitions.find(x=>x.id===w.id&&x.code===c.code),errors:string[]=[]
 if(!d||w.answers.length!==d.fields.length)return {errors:['Wrong workbook record or field count.']}
 const [decision,source,revision,page,scope,author,checker,date]=w.sign
 if(!['Confirm','Revise','New data'].includes(decision))errors.push('Signoff D'+d.sign+' needs a general release decision. Project-only, withdrawn and pending cases stay on hold.')
 for(const [i,x]of [source,revision,page,scope,author,checker].entries())if(!valid(x))errors.push('Signoff '+String.fromCharCode(69+i)+d.sign+' needs '+decisionLabels[i+1].toLowerCase()+'.')
 if(author&&author.toLowerCase()===checker.toLowerCase())errors.push('Use a separate checker on Signoff.')
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date<'1900-01-01'||date>new Date().toISOString().slice(0,10))errors.push('Check the issue date in Signoff K'+d.sign+'.')
 const values:string[]=[''],n:number[]=[0]
 const extra=inputs(d),e=w.extra
 if(Object.keys(e).some(k=>!Object.hasOwn(extra,k)))errors.push('Unexpected connection fields.')
 const special=d.id.startsWith('T')
 const nb=special?value(e.dn):c.dn!,aod=special?value(e.od):value(w.answers[0][0])
 for(const [i,[label,unit,kind,min]]of d.fields.entries()){
  const id=fieldId(d,i),[raw,note]=w.answers[i],loc=d.sheet+' F'+(d.start+i)+' ('+id+')'
  const rows=w.rows.filter(r=>r[0]===id)
  let x=raw
  if(/^schedule$/i.test(raw)){
   if(rows.length!==1||rows[0].some(v=>!v)||rows[0][8]!==unit||value(rows[0][2])!==nb||value(rows[0][3])!==aod){
    errors.push(loc+' needs one matching Schedule row with the same DN, OD and unit. Submit one configuration at a time.')
   }
   x=rows[0]?.[7]??''
  }else if(rows.length)errors.push(loc+' has unused Schedule rows. Resolve them before submission.')
  values.push(x)
  const v=value(x);n.push(v)
  if(kind==='text'){
   if((!valid(x)&&!/^N\/A$/i.test(x))||/^(doc|schedule|n\/a)$/i.test(x)&&(!valid(note)||note.length<3)||/^N\/A$/i.test(x)&&[1,2,d.fields.length].includes(i+1))errors.push(loc+' needs a specific answer or Doc with a source in G.')
  }else if(!Number.isFinite(v)||kind==='positive'&&v<=0||kind==='nonneg'&&v<0||unit==='mm'&&kind==='positive'&&!mm(v)||min!=null&&v<n[min===-1?i:min])
    errors.push(loc+' needs a valid '+unit+' value in range. '+label)
 }
 if(new Set(w.rows.map(r=>JSON.stringify([r[1],r[4],r[5],r[6]]))).size>1||special&&w.rows.some(r=>r[1]!==values[1]))errors.push('Use a single model, pipe specification, temperature and load case on Schedule for this release.')
 if(w.rows.some(r=>!d.fields.some((_,i)=>r[0]===fieldId(d,i))))errors.push('Unrecognised Schedule field.')
 const keys=Object.keys(extra)
 for(const k of keys)if(!valid(e[k])||(k!=='axis'&&k!=='basis'&&!Number.isFinite(value(e[k]))))errors.push('Confirm '+extra[k]+'.')
 if(errors.length)return {errors}
 if(!Number.isInteger(nb)||nb<1||nb>3000||!mm(aod)||aod>3000||aod<=nb*.5||aod>nb*2.5)errors.push('Check DN and outside diameter.')
 const expected=c.od??(c.family==='PR2'?(nb===1050?pipeBasis.large42.od:nb===1200?pipeBasis.large48.od:undefined):undefined)
 if(!special&&(!expected||aod!==expected))errors.push('The approved steel series requires OD '+expected+' mm.')
 const axis=special?e.axis:'Vertical'
 if(!directions.includes(axis)||['PTB','COUNTERWEIGHT'].includes(d.code)&&axis!=='Vertical')errors.push('Check qualified load direction.')
 const ti=d.code.startsWith('STRUT')?14:3
 const low=Object.hasOwn(extra,'low')?value(e.low):n[ti],high=Object.hasOwn(extra,'high')?value(e.high):n[ti+1]
 if(!Number.isFinite(low)||!Number.isFinite(high)||low< -273.15||high>1000||high<low)errors.push('Invalid service temperature range.')
 const limit=value(e.limit),wth=value(e.width),depth=value(e.depth),height=value(e.height),span=value(e.span)
 let kind='',dims:number[]=[],code=d.code,cap=c.cap??100000
 if(d.sheet==='Saddles'){
  kind='saddle'
  if(n[4]<aod/2+n[3]+n[9]-1e-7||n[5]<=n[4]||n[6]<=n[4])errors.push('A must clear the pipe, insulation and shell. Both roller axes must lie below A.')
  dims=[2*n[4],n[10],n[4],n[5],n[10],n[3],n[6],0]
  cap=Math.min(cap,n[13])
 }else if(!special){
  kind='roller'
  const stand=d.sheet==='Stands',drop=n[stand?13:6],face=n[stand?9:3],end=n[stand?10:4],bore=n[stand?12:5],waist=n[stand?11:7]
  const shaft=stand?value(e.shaft):n[9]
  if(!mm(shaft)||shaft>bore||waist<=bore/Math.cos(Math.PI/64)||waist>end||Math.abs(2*drop-aod-waist)>1e-6)errors.push('Check the shaft, bore and profile. The waist must equal twice the axis drop less OD and clear the bore.')
  if(stand&&(height<n[3]||height>n[4]||n[14]<=face||n[14]>n[5]||end>depth||drop+end/2>=height))errors.push('Check installed height, stand depth and opening around the mating roller.')
  dims=stand?[n[5],depth,height,drop,depth,face,end,shaft]:[face,end,drop+end/2,drop,end,face,end,shaft]
  cap=Math.min(cap,stand?Math.min(n[16],n[17]):n[12])
 }else{
  kind='interface'
  const riser=d.code==='STRUT-RISER',lag=d.code==='TR'?n[11]:0,opening=aod+2*lag
  if(!/^[A-Za-z0-9][A-Za-z0-9 ._+/-]{0,31}$/.test(values[1])||/^doc$/i.test(values[1]))errors.push('Give a public model code of up to 32 characters in the first field.')
  code=d.code+' · '+values[1]
  if(wth<opening||span<(riser?height:depth)||riser&&depth<opening)errors.push('The envelope and required pipe length must cover the interface.')
  if(d.code==='HS'){
   if(n[7]>n[9]-n[8]+1e-7||[n[10],n[11]].some(x=>x<n[8]||x>n[9])||Math.abs(n[10]-n[11])>n[7])errors.push('Check stroke, usable length and hot and cold settings.')
   cap=Math.min(n[5],n[6])
  }
  if(d.code==='PTB'){
   if(n[9]<=2*n[10]||n[11]>=n[9]||n[7]>=n[5]||n[6]>wth||height<n[5])errors.push('Check the tube, plate, vent and overall envelope.')
   cap=n[14]
  }
  if(d.code==='TR'&&(n[5]<=2*n[6]||n[7]>height))errors.push('Check trunnion wall and projection.')
  if(d.code==='COUNTERWEIGHT')cap=Math.min(n[10],n[11])
  if(d.code.startsWith('STRUT')){
   if(n[9]>n[10])errors.push('The pin must fit the mating bore.')
   if(d.code==='STRUT-INCLINED'&&(n[3]< -180||n[4]>180))errors.push('Check inclination limits.')
   cap=Math.min(n[12],n[13])
  }
  dims=[wth,depth,height,opening,span,lag,0,0]
 }
 if(dims.some((v,i)=>!(kind==='interface'&&i>=5&&v===0||kind==='saddle'&&i===7||mm(v))))errors.push('Use positive dimensions up to 20,000 mm with at most three decimal places.')
 if(w.rows.some(row=>!Number.isFinite(value(row[5]))||value(row[5])<low||value(row[5])>high))errors.push('The scheduled temperature must be within the confirmed range.')
 if(!(limit>0&&limit<=Math.min(cap,100000)+1e-9))errors.push('Enter a positive limit no higher than '+Math.floor(Math.min(cap,100000)*1e6)/1e6+' kN. Check the governing load case.')
 if(e.basis.length<5)errors.push('Identify the source detail for the connection values.')
 if(new TextEncoder().encode(JSON.stringify(w)).length>30000)errors.push('Shorten long notes using precise file and page references.')
 if(errors.length)return {errors}
 return {errors,profile:{code,rev:0,axis,kind,family:c.family,nb,od:aod,limit,low,high,dims,imported:true}}
}
