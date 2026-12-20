import rows from './clampWrap.json' with {type:'json'}

// Reviewed demo geometry. Dimensions A and C (F/2 for risers) are checked
// against both PHS books. pdms points to the PSL-PDMS-REF worksheet row
// in PHS_CODE_FILE_160917.xlsx. Its part mapping is not a load rating.
// PHS Newsletter 27 pp. 1–2 describes insulation outside the hot clamp.
// For the demo reserve a full A at the pin/rod axis before checking 25 mm.
// Stops, movements, thrust and the connecting hardware still require review.
export const wrapFamily=(code:string)=>['PA3','PA4','PA6','RY3','RY4','RP5'].includes(code)
export function clampRow(key:string){
 return Object.hasOwn(rows,key)?rows[key as keyof typeof rows]:undefined
}
export function clampSize(key:string,lag:number){
 const r=clampRow(key)
 if(!r)throw Error('No reviewed clamp geometry.')
 const span=(i:number)=>+(r.hi[i]-r.lo[i]).toFixed(2)
 return {width:+(span(0)+spacing(r,lag)-2*r.axis).toFixed(2),height:span(2),depth:span(1)}
}
// Spread a pressed riser within its published F range. This is a demo
// choice, not an assertion that the supporting steel has space for it.
function spacing(r:typeof rows['PA4-80-0-400'],lag:number){
 return r.maxF?Math.min(r.maxF,Math.max(2*r.axis,Math.ceil(r.od+2*(lag+r.bolt+50)))):2*r.axis
}
export function checkWrap(key:string,od:number,lag:number){
 const r=clampRow(key)
 if(!r||r.od!==od)return
 const axis=spacing(r,lag)/2
 const margin=+(axis-r.bolt-od/2-lag).toFixed(3)
 return {...r,axis,margin,clear:margin>=25}
}

