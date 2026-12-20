import {part,type Design,type Part} from './drawing.ts'
import {boreFor,validFitValue,type Fit} from './demoFit.ts'
import {assetsById,example,occurrence,resolve} from './training.ts'
import {cadFindings} from './cadReview.ts'
import {runLayout} from './runLayout.ts'

// PHS Pipe Clamps & Ancillaries, printed p.89, PA10, B (top thread) and R.
const clevis:Record<number,[number,number]>={
 15:[6,11],20:[6,14],25:[6,17],32:[10,21.5],40:[10,24.5],50:[10,30.5],
 65:[12,38],80:[12,44.5],100:[12,57.5],125:[16,70],150:[16,86],175:[20,99],
 200:[20,112],250:[20,139],300:[24,165],350:[24,181],400:[24,206],450:[24,232],
 500:[30,258],600:[30,309],750:[30,385]
}
const faceAsset:Record<string,string>={VS:'7df6aa9fa5d6075d',PA10:'cda4d799eb3d8e2e'}
const mm=(n:number)=>+n.toFixed(5)
// Local Z of the contact faces in the Blender demo assets, relative to
// the pipe centre. The VS pin extends above the load-bearing seat.
const face:Record<string,number>={VS:468.3997497558594,PA10:176}
export function resizeRun(d:Design,fit:Fit,available:Set<string>):{design?:Design,reason:string}{
 const stop=(reason:string)=>({reason})
 const layout=runLayout(d)
 if(!layout)return stop('Check station alignment, rods, seats and beam positions.')
 const {pipe,parts,stations,lag}=layout
 const {od,load,insulation}=fit,dn=boreFor(od)
 if(!dn||!validFitValue('od',od))return stop('Choose a listed pipe diameter.')
 if(!validFitValue('load',load)||load<=0||!validFitValue('insulation',insulation))return stop('Use 0–200 mm insulation and a positive load up to 250 kN, with at most two decimals.')
 if(Object.keys(d.adjustments??{}).length)return stop('Review and clear manual BOM overrides before resizing the run.')
 if(d.hydro||+d.s.move!==0||d.s.unit!=='kN')return stop('This demo requires a static load in kN with zero travel and no hydrotest case.')
 const s:Design["s"]={...d.s,nb:String(dn),load:String(load),lagging:String(insulation),insulation:String(insulation)}
 const replace=new Map<Part,Part>(),sleeves:Part[]=[]
 const outer=mm(od+2*insulation)
 let start=pipe.z-pipe.depth/2
 function segment(end:number){
  if(!insulation)return
  const p=part('demo-insulation',pipe.y,outer,outer,mm(end-start),pipe.x,'Insulation '+insulation+' mm / demo')
  sleeves.push({...p,innerOD:od,z:mm((start+end)/2),uid:lag[sleeves.length]?.uid})
 }
 replace.set(pipe,{...pipe,width:od,height:od,label:'DN'+dn+' pipe / reference'})
 for(const {hanger,rod,plate,beam} of stations){
  const saved=hanger.training!.demand
  if(saved.c.temp!==+s.temp||saved.fit.insulation||saved.c.factors?.x)return stop('Check temperature, travel and bare contact at the support seats.')
  // Insulation is interrupted at each bare-pipe seat. Never qualify a
  // continuously insulated support by substituting the bare pipe OD.
  const demand={...saved,fit:{od,load,insulation:0}}
  const {pick,reason}=resolve(demand,[],available)
  if(!pick)return stop(hanger.id+' · '+reason)
  const model=occurrence(demand,pick)
  const a=assetsById[hanger.id],scale=model.height/(a.max[2]-a.min[2])
  if(faceAsset[hanger.id]!==a.hash)return stop('Check seat coordinates against the updated model.')
  const y=mm(pipe.y-scale*(a.max[2]+a.min[2])/2)
  replace.set(hanger,{...hanger,...model,x:pipe.x,z:hanger.z,y})
  const thread=plate?pick.thread:clevis[dn]?.[0]
  if(!plate&&clevis[dn]?.[1]*2<od)return stop('PA10 seat radius is too small for this OD. Confirm the fit with PHS.')
  if(!thread||Math.min(beam.width,beam.depth,plate?.width??Infinity,plate?.depth??Infinity)<thread)return stop('Confirm top connection and rod clearance for '+pick.label+'.')
  const head=pipe.y-scale*face[hanger.id],top=beam.y+beam.height/2
  const length=mm(head-(plate?.height??0)-top)
  if(length<1||pipe.y-outer/2<=top)return stop('Insufficient beam clearance at '+pick.label+'.')
  const drop=example('RA2',[])
  drop.fit=demand.fit
  drop.c.temp=demand.c.temp
  drop.c.factors!.thread=thread
  drop.c.factors!.x=+length.toFixed(2)
  const r=resolve(drop,[],available)
  if(!r.pick||r.pick.thread!==thread)return stop('RA2 M'+thread+' · '+(r.reason||'Confirm thread and allowable load.'))
  if(plate)replace.set(plate,{...plate,y:mm(head-plate.height/2)})
  replace.set(rod,{...rod,label:r.pick.label,width:thread,depth:thread,height:length,thread,y:mm(top+length/2)})
  // Ten millimetres of visible cutback per side is illustrative only.
  const half=model.depth/2+(insulation?10:0)
  if(hanger.z-half-start<.01)return stop('A support overlaps a neighbouring station or the end of the pipe.')
  segment(hanger.z-half)
  start=hanger.z+half
 }
 const end=pipe.z+pipe.depth/2
 if(end-start<.01)return stop('The last support extends past the pipe end.')
 segment(end)
 const custom=parts.map(p=>replace.get(p)??p).concat(sleeves)
 if(custom.length>150)return stop('This run exceeds the project part limit.')
 const nominal=(v:string)=>v.replace(/^DN\d+\b/,'DN'+dn)
 const notes=d.notes.replace(/Static [\d.]+ kN input at each/, 'Static '+load+' kN input at each')
  .replace(/M\d+ rod lengths are model spans\./,'Rod lengths are model spans.')
  .replace(/\s*Demo lagging [\d.]+ mm stops at bare seats\.$/,'')+(insulation?' Demo lagging '+insulation+' mm stops at bare seats.':'')
 const design:Design={...d,custom,od,insulation,s,source:undefined,notes,title:nominal(d.title),system:nominal(d.system)}
 if(notes.length>1000||design.title.length>96||design.system.length>96)return stop('Shorten the project title, system or notes.')
 const conflict=cadFindings(design,custom).find(m=>m.includes('conflict.'))
 return conflict?stop(conflict):{design,reason:''}
}
