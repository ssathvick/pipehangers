import {openSheets} from './readReturn.ts'
import {caseById,fixedValues,caseHeaders,answerSchema,issue222,geometrySchema,merge222,type Answer222} from './geometryRules.ts'

export async function readGeometry(file:File,room:string,prior:Answer222[]){
 const {sheets,at,digest}=await openSheets(file)
 if(!room||[...sheets.keys()].sort().join('|')!=='Family notes|Instructions|Responses')throw Error('Use the original 222-case workbook in a demo workspace.')
 const get=(key:string)=>at('Responses',key)
 const col=(i:number)=>String.fromCharCode(65+i)
 ;[...caseHeaders,'Entry check'].forEach((name,i)=>at('Responses',col(i)+'1',name))
 for(const [cell,v] of sheets.get('Responses')!){
  if(!/^[A-W]\d+$/.test(cell)||Number(cell.slice(1))>223){
   if(v.value||v.formula)throw Error('Unexpected entry in Responses '+cell+'. Keep the 222 case rows.')
  }
 }
 const seen=new Set<string>(),updates:Answer222[]=[],errors:string[]=[]
 for(let i=2;i<=223;i++){
  const id=get('A'+i),c=caseById.get(id)
  if(!c||seen.has(id))throw Error('Responses A'+i+' has a missing, unknown or duplicate case ID.')
  seen.add(id)
  fixedValues(c).forEach((v,k)=>{
   const cell=col(k)+i,t=get(cell)
   if(typeof v==='number'?(!/^-?\d+(\.\d+)?$/.test(t)||+t!==v):v!==t)throw Error('Restore '+cell+' to '+v+' for '+id+'.')
  })
  const values=Array.from('JKLMNOPQRSTUV',key=>get(key+i))
  if(!values.some(Boolean))continue
  const [decision,part,grade,,,,,,,source,issue,checker,notes]=values
  const number=(j:number)=>!values[j]?null:/^-?(?:\d+\.?\d*|\.\d+)$/.test(values[j])?Number(values[j]):NaN
  const r=answerSchema.safeParse({id,decision,part,grade,seat:number(3),span:number(4),access:number(5),limit:number(6),low:number(7),high:number(8),source,issue,checker,notes})
  const error=r.success?issue222(r.data):'Check '+r.error.issues[0].path.join(' ')+'. '+r.error.issues[0].message
  if(error||!r.success){errors.push('Row '+i+' ('+id+') · '+error);continue}
  if(!prior.some(p=>p.id===id&&JSON.stringify(p)===JSON.stringify(r.data)))updates.push(r.data)
 }
 if(errors.length)throw Error(errors.length+' invalid rows. '+errors.slice(0,6).join(' / '))
 if(!updates.length)throw Error('No changed answers. Enter Confirm or Exclude and the evidence in Responses.')
 const result=geometrySchema.safeParse({room,digest,file:file.name,rows:merge222(prior,updates),updated:updates.map(a=>a.id)})
 if(!result.success)throw Error('Shorten the workbook name to 160 characters and use plain text.')
 return result.data
}
