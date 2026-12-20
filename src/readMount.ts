import {openSheets} from './readReturn.ts'
import {caseById} from './geometryRules.ts'
import {template17,fields17,ids17,mountSchema,check17,type Row17} from './mountRules.ts'
export async function read17(file:File,room:string){
 const {at,sheets,digest}=await openSheets(file)
 const spec=template17
 const tabNames=['Review',...Object.keys(spec.ids),'Cases','Catalogue','START.HERE']
 if([...sheets.keys()].sort().join('|')!==tabNames.sort().join('|'))throw Error('Use the 17-case mounting workbook with its eight original tabs.')
 const seen=new Set<string>(),rows:Row17[]=[]
 function compare(tab:string,addr:string,expected:string|number,allowComputed=false){
  const cell=sheets.get(tab)!.get(addr)
  if(allowComputed&&cell?.formula&&!['invalid','formula'].includes(cell.formula)){
   if(!cell.value)return
  }else at(tab,addr)
  const val=cell?.value??''
  if(!val||(typeof expected==='string'?val!==expected:!Number.isFinite(+val)||Math.abs(+val-expected)>1e-7))
   throw Error('Restore '+tab+' '+addr+' to '+expected+'. Keep the original test conditions.')
 }
 for(let i=7;i<=23;i++){
  const id=at('Cases','B'+i),c=caseById.get(id)
  if(!c||!ids17.includes(id)||seen.has(id))throw Error('Missing or duplicate case at Cases B'+i+'.')
  seen.add(id)
  const [span,access,gap]=spec.test[id as keyof typeof spec.test]
  const fixed=[c.family,c.dn,c.od,c.insulation,c.load,c.temp,c.vertical?'Vertical':'Horizontal',c.contact,c.seat,gap,span,access]
  fixed.forEach((v,j)=>compare('Cases',String.fromCharCode(67+j)+i,v,j===8))
 }
 for(const [addr,v] of sheets.get('Cases')!)if(/^B\d+$/.test(addr)&&Number(addr.slice(1))>23&&(v.value||v.formula))throw Error('Do not add case rows.')
 for(const [family,ids] of Object.entries(spec.ids)){
  const fields=fields17(family)
  for(const [,r,label,unit] of fields){at(family,'B'+r,label);at(family,'C'+r,unit)}
  for(const [addr,cell] of sheets.get(family)!){
   const match=/^([A-Z]+)(\d+)$/.exec(addr)
   if(!match||!cell.value&&!cell.formula)continue
   if((match[1].length>1||match[1].charCodeAt(0)>=69+ids.length)&&+match[2]>=5)throw Error('Unexpected column at '+family+' '+addr+'.')
   if(match[1]>='E'&&+match[2]>=16&&!fields.some(f=>f[1]===+match[2])&&!cell.formula)
    throw Error('Unexpected entry in '+family+' '+addr+'. Fill only answer cells.')
  }
  ids.forEach((id,j)=>{
   const col=String.fromCharCode(69+j),c=caseById.get(id)!
   at(family,col+'5',id)
   ;[c.dn,c.od,c.insulation,c.load,c.temp,c.seat].forEach((n,k)=>compare(family,col+(6+k),n,true))
   const values:Row17['values']={}
   for(const [key,n,,,rule]of fields){
    const raw=at(family,col+n)
    if(!raw)continue
    if(rule==='text'||Array.isArray(rule))values[key]=raw
    else{
     if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(raw))throw Error(family+' '+id+' '+col+n+' needs a number or an Excel date.')
     values[key]=Number(raw)
    }
   }
   rows.push({id,values})
  })
 }
 const parsed=mountSchema.safeParse({room,file:file.name,digest,rows})
 if(!parsed.success)throw Error('Keep responses under 850 characters and use a short .xlsx filename.')
 const errors=check17(parsed.data,false)
 if(errors.length)throw Error(errors.length+' issues. '+errors.slice(0,10).join('\n'))
 return parsed.data
}
