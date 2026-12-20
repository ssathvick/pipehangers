import type {Part} from './drawing.ts'

export const views = ['3D','Elevation','Side','Plan'] as const
export type View = typeof views[number]
export type Projection = Exclude<View,'3D'>
export const viewLabel = (view:Projection) =>
  'Schematic '+(view==='Elevation'?'elevation':view.toLowerCase()+' view')+' in millimetres'

// Side is depth against height. Plan is width against depth, with Z up.
export function projectView(parts:Part[],side=false){
 return parts.map(p=>{
  const a=p.angle*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
  return {...p,id:'envelope',angle:0,x:side?p.z:p.x,y:side?p.y:-p.z,width:side?p.depth:p.width*c+p.height*s,height:side?p.height*c+p.width*s:p.depth}
 })
}
