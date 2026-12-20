import {defaults,select} from './selection.ts'
import {canSize} from './accessories.ts'
export const springFigures=['VS','VSF','VSH','H1','V1']
export function matchSpring(id:string,load:string,move:string,direction:string){
 if(!springFigures.includes(id)||!canSize(id)||!['Up','Down'].includes(direction))return
 const mode=id==='H1'||id==='V1'?1:0
 const values={...defaults,load,move,direction,unit:'kN',series:id==='VSH'?'High load':'Standard',layout:id==='V1'?'Vertical':'Horizontal',type:id==='VSF'?'F':'A'}
 const match=select(mode,values).find(v=>v.id===id)
 return {match,values}
}
