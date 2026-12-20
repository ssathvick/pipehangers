import mounting from '../native/geometry/frame-mounts.json' with {type:'json'}
import type {Book} from './catalog.ts'
import type {Part} from './drawing.ts'

// Only for shared demo frames. A component interface is not a complete load path.
// This same indexed edition is embedded in the three .NET training hosts.
export type Mount={code:string,book:Book,page:number,note:string,pdms?:boolean,rod?:number,limit?:number,
 plate?:[number,number,number,number],foot?:[number,number],flange?:[number,number],radius?:number}
const rows=mounting as unknown as Record<string,Mount>
export const mountEdition='PHS-1'
export function frameMount(p:Part,legacy=false){
 const t=p.training
 if(legacy||!t||t.reference||t.rev!==0||t.geometry)return
 const key=t.demand.code==='PA21'?p.label.split(' · ')[0]:p.label
 const r=rows[key]
 if(!r||r.code!==t.demand.code&&!(t.demand.code==='PCS'&&r.code.startsWith('PCS-'))||r.rod&&p.thread&&r.rod!==p.thread)return
 return r
}
export function mountParts(p:Part,legacy=false){
 const t=p.training!,{load,od}=t.demand.fit
 const row=frameMount(p,legacy)
 const fallback=load<=5?12:load<=20?16:24
 // A pin, a clamp bolt or a spring base bolt cannot determine a drop thread.
 // For a spreader each illustrative drop is screened at the full station load.
 const rod=row?.rod&&row.limit&&load<=row.limit&&(!row.radius||od<=row.radius*2)?row.rod:0
 const plate=row?.plate&&rod?row.plate:undefined
 const foot=row?.foot
 const x=t.demand.c.factors?.x
 const flange=row?.flange&&x&&x>=63&&x<=row.flange[1]?x:0
 return {row,rod,diameter:rod||fallback,plate,foot,flange,
  thickness:plate?.[1]??(fallback<=12?8:12),
  rodLabel:rod?'M'+rod+' rod · SIM length':'SIM rod Ø'+fallback,
  plateLabel:plate?'UA5M'+String(rod).padStart(2,'0')+' · demo pair':foot?'SIM pad · PHS footprint':'SIM bearing plate',
  beamLabel:flange?'SIM I-beam · flange '+flange+' mm':'SIM I-beam'}
}
export function drilling(label?:string){
 if(!label?.endsWith(' · demo pair'))return
 const k=label.split(' ')[0]
 return rows[k.replace('UA5','UA1')]?.plate
}
