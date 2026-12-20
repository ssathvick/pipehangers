import type {Design,Part} from './drawing.ts'

// Explicitly recognize only straight, unrotated demo runs with a separate
// RA2 drop at each station. Never infer a joint from "nearest" geometry.
export function runLayout(d:Design){
 const lag=d.custom.filter(p=>p.id==='demo-insulation')
 const parts=d.custom.filter(p=>p.id!=='demo-insulation')
 const pipes=parts.filter(p=>p.id==='pipe')
 if(pipes.length!==1)return
 const pipe=pipes[0]
 if(parts.some(p=>p.x!==pipe.x||p.angle!==0))return
 if(lag.some(p=>p.x!==pipe.x||p.y!==pipe.y||p.angle!==0||p.innerOD!==pipe.width))return
 const stations:{hanger:Part,beam:Part,rod:Part,plate?:Part}[]=[]
 for(const hanger of parts.filter(p=>p.id==='VS'||p.id==='PA10')){
  if(hanger.training?.demand.code!==hanger.id)return
  const at=parts.filter(p=>p!==pipe&&p.z===hanger.z)
  const beam=at.find(p=>p.id==='beam'),rod=at.find(p=>p.id==='rod'),plate=at.find(p=>p.id==='plate')
  if(!beam||!rod||!/^RA2M\d+$/.test(rod.label)||!!plate!==(hanger.id==='VS')||at.length!==(plate?4:3))return
  stations.push({hanger,beam,rod,plate})
 }
 if(!stations.length||stations.reduce((n,t)=>n+(t.plate?4:3),1)!==parts.length)return
 return {parts,pipe,lag,stations:stations.sort((a,b)=>a.hanger.z-b.hanger.z)}
}
