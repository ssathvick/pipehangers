import {pipeBasisNote} from './steelPipe.ts'
import {cryoRows} from './accessories.ts'
import {select,loadN} from './selection.ts'
import type {Part,Design} from './drawing.ts'
export type MountInfo={id:string,bearing:string,layer:string,jacket:string,qty:number,thickness:number}
export type Approval={grade?:string,mounting?:MountInfo,service?:string,minLoad?:number,item?:string,imported?:boolean,axis:string,family:string,code:string,kind:string,rev:number,nb:number,od:number,limit:number,low:number,high:number,dims:number[]}
export function importedLabel(a:Approval){
 return a.family==='PR2'?a.code+' · H'+a.dims[2]:a.code
}
export function workbookLayout(a:Approval,d:Design,p:Part){
 const {family,nb,od,axis,low,high,limit,rev,dims:[W,B,H,,span,F]}=a
 const vertical=a.kind==='family'||a.kind==='mount17'?a.dims[6]===1:family==='STRUT-RISER',lag=a.kind==='mount17'||a.kind==='family'||a.kind==='saddle'||family==='TR'?F:0
 const code=importedLabel(a),n=loadN(d.s),t=Number(d.s.temp)
 const label=(vertical?'PHS riser DN':'PHS pipe DN')+nb+' / '+code+' / approved R'+rev
 const issue=p.id!==family||p.label!==code||p.angle!==0?'Select the exact approved part in its unrotated position.':
  d.od!==od||Number(d.s.nb)!==nb||d.insulation!==lag||Number(d.s.lagging)!==lag?'Check the pipe size and installed insulation.':
  a.kind==='family'&&(d.s.service22!==a.service||n<(a.minLoad??0)*1000)?'Check the approved service case and minimum load.':
  d.s.forceAxis!==axis||!(n>0&&n<=limit*1000)||!d.s.temp.trim()||!(t>=low&&t<=high)?'Check the approved load direction, magnitude and operating temperature.':
  a.grade&&p.material!==a.grade||a.kind==='mount17'&&p.material!==a.service?'Restore the reviewed mounting grade.':
  family==='PR2'&&Number(d.s.height)!==H?'The stand setting differs from the approved height.':''
 return {label,issue,od,dims:[W,H,B],vertical,length:Math.max(600,od*3,span*2),range:'',
 limits:'Revision '+rev+' · '+axis+' · '+limit+' kN · '+low+' to '+high+' °C · insulation '+lag+' mm'}
}
export function releasedAssembly(a:Approval,d:Design,load:string,temp:string){
 if(!a.imported)throw Error('Select an approved workbook record.')
 const [width,depth,height,,,lag]=a.dims
 const insulation=a.kind==='mount17'||a.kind==='family'||a.kind==='saddle'||a.family==='TR'?lag:0
 const p:Part={...(a.grade?{material:a.grade}:a.kind==='mount17'?{material:a.service}:{}),uid:crypto.randomUUID(),id:a.family,label:importedLabel(a),width,height,depth,price:0,x:0,y:0,z:0,angle:0}
 const s={...d.s,...(a.kind==='family'?{service22:a.service!}:{}),nb:String(a.nb),load,unit:'kN',temp,forceAxis:a.axis,lagging:String(insulation),height:String(height)}
 const update={od:a.od,insulation,s,custom:[p],source:undefined}
 const {issue}=workbookLayout(a,{...d,...update},p)
 if(issue)throw Error(issue)
 return update
}
export const profileKey=(label:string)=>label.startsWith('PR2-')?label.split(' · ')[0]:
 /^CGS-[A-D] · DN/.test(label)?label.split(' · ').slice(0,2).join(' · '):label
export const reviewedLabel=(label:string)=>/ \/ approved R[1-9]\d*\b/.test(label)
export function approvedLayout(a:Approval,d:Design,p:Part){
 const {od,code,family,nb,low,high,limit,rev,dims:[A,B,C,D,E,F,G]}=a
 if(a.imported)return workbookLayout(a,d,p)
 const vertical=family==='PA7'||family==='PA6',w=Math.max(120,od*1.6)
 const e=+d.s.riserBand,f=+d.s.rodCentres,t=+d.s.temp,n=loadN(d.s)
 const cryo=a.kind==='cryo',saddle=a.kind==='saddle'
 const lag=cryo||saddle?F:0
 const expected=cryo?code+' · '+G+' kg/m³ · '+F+' mm · L'+B:family==='PR2'?code+' · H'+C:code
 const m=select(d.mode,d.s).find(x=>x.id===family&&(cryo?x.code===family:x.code===expected))
 const dims=vertical?[f,e,od+2*A]:family==='PA8'?[B,C+D,E]:family==='PA10'?[w,w*1.15,w*.77]:[A,C,B]
 const suffix=vertical?' E'+Math.round(e*1000)/1000+' F'+Math.round(f*1000)/1000:''
 const label=(vertical?'PHS riser DN':'PHS pipe DN')+nb+' / '+expected+' / approved R'+rev+suffix
 const issue=expected!==p.label||family!==p.id?'Choose the approved configuration · '+expected+'.':
    p.angle!==0?'Use the approved unrotated arrangement.':
    d.insulation!==lag||(lag===0&&+d.s.lagging>0)?lag?'Set installed insulation to '+lag+' mm.':'Use the approved unrotated bare-pipe arrangement.':
    cryo&&(+d.s.density!==G||+d.s.insulation!==F||cryoRows(d.s,n)[0]?.length!==B)?'Check PUF density, insulation and cradle length.':
    family==='PR2'&&+d.s.height!==C?'Check the exact roller setting.':
    !(Math.abs(d.od-od)<.05)||+d.s.nb!==nb?'Set DN '+nb+' and OD '+od+' mm for this size.':
    !d.s.temp?.trim()||!(t>=low&&t<=high)||!(n>0&&n<=limit*1000)?'Check the approved load and temperature range.':
    vertical&&!(e>=E&&e<=D&&f>=F&&f<=G)?'Enter approved project E and F dimensions.':
    d.mode===10&&a.axis!=='Fit only'&&d.s.forceAxis!==a.axis?'Select the approved load direction · '+a.axis:
    !m?'Recheck this size against the current selection inputs.':''
 return {dims,od,issue,vertical,label,length:Math.max(600,od*3,(vertical?e:E)*2),
  range:vertical?'E '+E+'–'+D+' mm · F '+F+'–'+G+' mm':'',
  limits:(lag?'Installed insulation '+lag+' mm · ':'')+'Revision '+rev+' · '+a.axis+' · '+limit+' kN screening limit · '+low+' to '+high+' °C'}
}
export function approvedReference(a:Approval,p:Part,d:Design,parts:Part[],confirmation:string){
 const model=approvedLayout(a,d,p),{dims,od,length,vertical,label}=model
 const token=JSON.stringify([a.rev,p.uid,p.label,p.x,p.y,p.z,p.angle,d.uid,d.s,d.od,d.insulation])
 const check=(a.imported?'I verified the line class, mounting detail, operating case and orientation for this exact revision. ':'')+(pipeBasisNote(a.family,a.nb)?'I checked the project steel pipe class, DN '+a.nb+' and OD '+a.od+' mm. ':'')+'I checked the approved installation and project clearances for '+a.code+' (R'+a.rev+').'
 const issue=model.issue||(confirmation!==token?'Confirm the arrangement to add a pipe reference.':'')
 return {...model,token,check,issue,apply:()=>{
   if(issue)throw Error(issue)
   const pipe:Part={id:'pipe',label,x:p.x,y:p.y,z:p.z,width:od,height:vertical?length:od,depth:vertical?od:length,angle:0,price:0,uid:crypto.randomUUID()}
   return [...parts.map(t=>t===p?{...t,width:dims[0],height:dims[1],depth:dims[2]}:t),pipe]
 }}
}
