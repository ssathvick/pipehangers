import examples from '../native/geometry/tour.json' with {type:'json'}
import type {Fit} from './demoFit'
import type {Conditions} from './demoSizing'

export const practiceProducts=new Map(examples.map(r=>[r.code,r]))
export type Trial={code:string,fit?:Fit,c?:Conditions}
export type TrialProps={trial:Trial,changeTrial:(next:Trial)=>void}
export function seedTrial(code?:string):Trial{
 return {code:code&&practiceProducts.has(code)?code:'PA2'}
}

// Store only course choices. Reconstruct the catalogue row and simulator result
// on every visit. A bookmark from the first, clamp-only tour is still usable.
export function readTrial(saved?:Trial & {load?:number,od?:number}):Trial|undefined{
 if(!saved||typeof saved!=='object')return
 if(!saved.code&&[88.9,114.3,168.3].includes(saved.od!)&&[2,5,8,50].includes(saved.load!))
  return {code:'PA2',fit:{od:saved.od!,insulation:0,load:saved.load!}}
 if(!practiceProducts.has(saved.code))return
 const {code,fit,c}=saved
 const num=(n:number)=>typeof n==='number'?n:NaN
 const clean:Trial={code}
 if(fit)clean.fit={od:num(fit.od),insulation:num(fit.insulation),load:num(fit.load)}
 if(c&&typeof c.duty==='string'){
  const f=c.factors
  clean.c={duty:c.duty,temp:num(c.temp),density:num(c.density),listed:c.listed===true,down:c.down===true}
  if(f&&typeof f.axis==='string'&&typeof f.variant==='string')
   clean.c.factors={x:num(f.x),y:num(f.y),thread:num(f.thread),axis:f.axis,variant:f.variant}
 }
 return clean
}
