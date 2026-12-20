import {lazy,Suspense,type ComponentProps} from 'react'
import './viewer.css'
const WebGLViewer=lazy(()=>import('./Viewer'))
// Render a poster while Three.js loads. Pages without a model skip the 3D engine.
export default function Interactive(props:ComponentProps<typeof WebGLViewer>){
 const {p,showcase,hero,small}=props
 const preview=<div className={'viewer '+(showcase||hero||small?'compact ':'')+(showcase?'showcase ':'')+(hero?'feature':'')}><img src={p.img} alt={p.name}/></div>
 return <Suspense fallback={preview}><WebGLViewer {...props}/></Suspense>
}
