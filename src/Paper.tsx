import {Help} from './Guide'
import {useEffect,useRef,useState} from 'react'
import type {PaperMark} from './sheets'
export function Paper({pages,close,save}:{pages:PaperMark[][],close:()=>void,save:()=>void}){
 const [i,set]=useState(0),dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{dialog.current?.showModal()},[])
 return <dialog className="paperPreview" aria-label="A4 drawing preview" onCancel={close} ref={dialog}>
 <div className="buttons"><b>A4 · Sheet {i+1} / {pages.length}</b><Help topic="sheet" section={2}/>
 <button className="outline" disabled={!i} onClick={()=>set(i-1)}>Previous</button>
 <button className="outline" disabled={i+1===pages.length} onClick={()=>set(i+1)}>Next</button>
 <button className="primary" onClick={save}>Download A4 PDF</button>
 <button className="outline" onClick={close}>Close preview</button></div>
 <svg viewBox="0 0 297 210" role="img" aria-label={'Drawing sheet '+(i+1)}>
 {pages[i].map(({kind,x,y,w,h,color,weight,caption,bold},j)=>{
  const outline={stroke:color,strokeWidth:weight,fill:'none'}
  if(kind==='line')return <line key={j} {...outline} x1={x} y1={y} x2={w} y2={h}/>
  if(kind==='rect')return <rect key={j} {...outline} x={x} y={y} width={w} height={h}/>
  if(kind==='circle')return <circle key={j} {...outline} cx={x} cy={y} r={w}/>
  return <text key={j} x={x} y={y} fill={color} fontFamily="Arial, sans-serif" fontWeight={bold?700:400} fontSize={h}>{caption}</text>
 })}</svg></dialog>
}
