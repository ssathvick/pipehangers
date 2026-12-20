import type {Design,Part} from './drawing.ts'

export const drawingType='Pipe support assembly'
export function isUTM(n:number){return Number.isInteger(n)&&((n>=32601&&n<=32660)||(n>=32701&&n<=32760))}
export function zoneLabel(n:number){if(!isUTM(n))throw Error('Select a WGS 84 UTM zone.');return String(n%100)+(n>=32700?'S':'N')}
export function geoReady(d:Design){
 return !!d.wkid&&isUTM(d.wkid)&&d.east!=null&&d.east>=100000&&d.east<=900000&&d.north!=null&&d.north>=0&&d.north<=10000000&&Number.isFinite(d.elevation)&&!!d.datum?.trim()&&d.orientation.trim()!==''&&Number.isFinite(+d.orientation)
}

// Keep the same IFC occurrence when a generated assembly becomes editable.
export function occurrenceUid(d:Design,p:Part,i:number){
 if(p.uid)return p.uid.toLowerCase()
 if(!d.uid)throw Error('Assign a project identifier before model exchange.')
 const seed=d.uid.toLowerCase()
 return seed.slice(0,-4)+(parseInt(seed.slice(-4),16)^(1000+i)).toString(16).padStart(4,'0')
}
export function identityIssue(d:Design,parts:Part[]){
 if(!d.uid)return 'Assign a project identifier before model exchange.'
 const ids=parts.map((p,i)=>occurrenceUid(d,p,i))
 const root=BigInt('0x'+d.uid.replaceAll('-',''))
 const reserved=ids.some(uid=>{
  const n=BigInt('0x'+uid.replaceAll('-',''))^root
  return (n>=1n&&n<=12n)||(n>=2000n&&n<BigInt(2000+parts.length*2))||(n>=5000n&&n<BigInt(5000+parts.length))
 })
 return reserved||new Set(ids).size!==parts.length?'Duplicate IFC identifiers. Save a copy to assign fresh identifiers.':''
}
