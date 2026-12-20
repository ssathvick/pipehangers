import {unzipSync,strFromU8} from 'fflate'
import {reproduce,type Input} from './iqCost.ts'

export type Grid=(string|number)[][]
export const tolerance=1e-5
const cases={'golden_22925.json':[10,316],'golden_csh_matrix.json':[169,3549],'golden_rig_matrix.json':[341,11253]}
type Suite=keyof typeof cases
// Accept only data from the reference kit. Never load its scripts or spreadsheet macros.
export function selectedZip(data:Uint8Array,accept:(name:string)=>boolean,max=5e6){
 let total=0
 const seen=new Set<string>()
 return unzipSync(data,{filter:f=>{
  if(!accept(f.name))return false
  if(seen.has(f.name)||(total+=f.originalSize)>max||seen.size>12)throw Error('Duplicate or oversized document content.')
  seen.add(f.name)
  return true
 }})
}
export function validateKit(bytes:Uint8Array,stock=false){
 if(bytes.length>50e6)throw Error('Use the smaller accuracy test kit ZIP.')
 const nested=Object.values(selectedZip(bytes,n=>/(^|\/)PHS_Accuracy_Test_Kit\.zip$/i.test(n)))
 if(nested.length>1)throw Error('Select just one accuracy test kit.')
 const files=selectedZip(nested[0]||bytes,n=>Object.hasOwn(cases,n)||n==='tables.json')
 const get=(name:string)=>{
  if(!files[name])throw Error('Missing '+name+'. Choose the original accuracy kit or the additional inputs ZIP.')
  return JSON.parse(strFromU8(files[name]))
 }
 const tables=get('tables.json')
 const cells:Grid=[['Suite','Type','Node','Row','Column','Excel','SupportIQ','Absolute difference','Difference %','Result','Formula text','Review notes']]
 const summary:Grid=[['Suite','Cases','Checked','Passed','Failed','Largest difference','Blank cells skipped','Cases with notes']]
 for(const name of Object.keys(cases) as Suite[]){
  const rows=get(name),[expectedRows,numeric]=cases[name]
  if(!Array.isArray(rows)||rows.length!==expectedRows)throw Error('Incomplete test cases in '+name)
  let passed=0,failed=0,max=0,blank=0,notes=0
  const ids=new Set<string>()
  for(const g of rows){
   const id=JSON.stringify([g.type,g.node,g.row])
   if(ids.has(id)||!['CSH','RH'].includes(g.type)||!g.inputs||!g.expected)throw Error('Invalid or repeated case in '+name)
   ids.add(id)
   let trace:Input={},warnings:string[]=[]
   try{({trace,warnings}=reproduce(tables,g.inputs,g.type==='RH',stock))}
   catch(e){warnings=[(e as Error).message]}
   if(warnings.length)notes++
   for(const [key,v] of Object.entries(g.expected)){
    if(v===null){blank++;continue}
    if(typeof v!=='number'||!Number.isFinite(v)||!/^[A-Z]{1,3}$/.test(key))throw Error('Invalid comparison value in '+name)
    const value=trace[key],delta=Number.isFinite(value)?Math.abs(v-value):Infinity
    const ok=delta<=tolerance
    if(ok)passed++;else failed++
    max=Math.max(max,delta)
    cells.push([name,g.type,String(g.node),String(g.row),key,v,value??'Unavailable',isFinite(delta)?delta:'Unavailable',v&&isFinite(delta)?delta/Math.abs(v)*100:'—',ok?'Pass':'Review',String(g.formulas?.[key]||''),warnings.join(' / ')])
   }
  }
  if(passed+failed!==numeric)throw Error('Unexpected number of numeric cells in '+name)
  summary.push([name,rows.length,passed+failed,passed,failed,isFinite(max)?max:'Unavailable',blank,notes])
 }
 return {summary,cells,stock,failed:cells.filter(r=>r[9]==='Review').length}
}
export async function reviewBook(title:string,pages:Record<string,Grid>){
 const write=(await import('write-excel-file/browser')).default
 const safe=(v:string|number)=>typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:v
 return write(Object.entries(pages).map(([sheet,rows])=>({sheet,
  columns:rows[0].map((v,i)=>({width:Math.min(52,Math.max(16,String(v).length+4,...rows.slice(1,60).map(r=>String(r[i]??'').length+2)))})),
  data:[[title],...rows].map((r,i)=>r.map(v=>i>1?safe(v):{value:safe(v),textColor:'#FFFFFF',backgroundColor:i?'#10655D':'#163A51',fontWeight:'bold' as const}))
 }))).toBlob()
}
