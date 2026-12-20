export const letter=(i:number):string=>i>26?'A'+String.fromCharCode(38+i):String.fromCharCode(64+i)
export const offset=(s:string)=>[...s].reduce((n,c)=>26*n+c.charCodeAt(0)-64,0)
export const details=['C52','E52','C53','E53','C54','E54']
type Layout={name:string,ids:string[],from:number,to:number}
type Sheet=Map<string,{value:string,formula:string}>
export function editableCell(t:Layout,key:string){
 if(!t.from)return details.includes(key)
 const m=/^([A-Z]+)([1-9]\d*)$/.exec(key)
 if(!m)return false
 const col=offset(m[1]),i=Number(m[2])
 return col>=t.from&&col<=t.to&&i>=8&&i<8+t.ids.length
}
// Compare printed data rather than cached formula results. Excel rewrites formulas
// and numeric precision on save. Sheet order and display formatting are immaterial.
export async function stamp(t:Layout,sheet:Sheet){
 const fixed:string[]=[]
 for(const [k,c] of sheet){
  if(editableCell(t,k)||c.formula||!c.value)continue
  const value=/^-?\d+\.\d+$/.test(c.value)?String(+Number(c.value).toPrecision(12)):c.value
  fixed.push(k+'='+value)
 }
 const bytes=new TextEncoder().encode(JSON.stringify(fixed.sort()))
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
}
