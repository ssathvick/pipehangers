import {strFromU8,unzipSync} from 'fflate'
import {definitions,fieldId,inputs,workbookSchema,type Entry} from './workbookRules.ts'
type Cell={value:string,formula:string}
type Sheet=Map<string,Cell>
export async function openSheets(file:File,Parser:typeof DOMParser=DOMParser){
 if(!/\.xlsx$/i.test(file.name)||file.size>3*1024*1024)throw Error('Choose the PHS .xlsx return under 3 MB.')
 const bytes=new Uint8Array(await file.arrayBuffer()),seen=new Set<string>()
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
 let size=0
 const zip=unzipSync(bytes,{filter:x=>{
  size+=x.originalSize
  if(seen.has(x.name)||seen.size>170||size>12e6||/vbaProject|externalLinks|embeddings|\.bin$|\.\./i.test(x.name))throw Error('Use the original .xlsx format without macros, linked workbooks or embedded objects.')
  seen.add(x.name)
  return /^xl\/(worksheets\/sheet\d+\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml)$/.test(x.name)
 }})
 function xml(name:string){
  if(!zip[name])throw Error('The PHS workbook is missing a required sheet or index.')
  const data=strFromU8(zip[name])
  if(/<!DOCTYPE|<!ENTITY/i.test(data))throw Error('Unsupported workbook XML.')
  const doc=new Parser().parseFromString(data,'application/xml')
  if(doc.getElementsByTagName('parsererror').length)throw Error('Invalid workbook XML.')
  return doc
 }
 const elements=(node:Document|Element,tag:string)=>Array.from(node.getElementsByTagNameNS('*',tag))
 const getText=(n:Element)=>elements(n,'t').map(x=>x.textContent).join('')
 const ss=zip['xl/sharedStrings.xml']?elements(xml('xl/sharedStrings.xml'),'si').map(getText):[]
 const rels=new Map(elements(xml('xl/_rels/workbook.xml.rels'),'Relationship').map(el=>[el.getAttribute('Id'),el.getAttribute('Target')!]))
 const book=xml('xl/workbook.xml')
 if(['1','true'].includes(elements(book,'workbookPr')[0]?.getAttribute('date1904')??''))throw Error('Use the standard Excel 1900 date system.')
 const sheets=new Map<string,Sheet>()
 for(const el of elements(book,'sheet')){
  const name=el.getAttribute('name')!,path=rels.get(el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'))??''
  if(!name||sheets.has(name)||! /^(?:\/xl\/)?worksheets\/sheet\d+\.xml$/.test(path))throw Error('Unexpected or duplicate worksheet.')
  const sheet:Sheet=new Map()
  for(const cell of elements(xml(path.startsWith('/')?path.slice(1):'xl/'+path),'c')){
   const key=cell.getAttribute('r')!,t=cell.getAttribute('t')
   if(!key||sheet.has(key))throw Error('Duplicate or missing cell address in '+name+'.')
   const v=elements(cell,'v')[0]?.textContent??''
   const value=t==='inlineStr'?getText(cell):t==='s'?ss[Number(v)]:v
   const f=elements(cell,'f')[0]
   sheet.set(key,{value:value?.trim()??'',formula:f?f.textContent||'formula':t==='e'||t==='b'?'invalid':''})
  }
  sheets.set(name,sheet)
 }
 function at(name:string,key:string,expected?:string){
  const s=sheets.get(name)
  if(!s)throw Error('The '+name+' tab is missing. Use the original PHS template.')
  const cell=s.get(key)
  if(expected!=null){
   if(cell?.value!==expected||cell.formula&&!(name==='Signoff'&&/^HYPERLINK\(/i.test(cell.formula)&&cell.formula.endsWith('"'+expected+'")')))throw Error(name+' '+key+' should contain '+expected+'. Keep the original rows, labels and units.')
  }else if(cell?.formula)throw Error(name+' '+key+' contains a formula or invalid value. Paste the result as a value.')
  return cell?.value??''
 }
 return {at,sheets,digest}
}
export async function readReturn(file:File,demo=false):Promise<Entry[]>{
 const {at,sheets,digest}=await openSheets(file)
 at('Register','C9','PHS record');at('Signoff','D7','Decision');at('Schedule','C7','Field ID')
 const sample=sheets.has('Demo Inputs')
 if(sample&&!demo||!demo&&/^PHS-SIMULATION-/i.test(file.name))throw Error('Open Demo mode to use the simulated workbook. It cannot be submitted to the live catalogue.')
 if(!sample&&demo)throw Error('Use Download demo Excel. Live workbooks are disabled in this exercise.')
 const keys=['limit','low','high','height','depth','shaft','dn','od','width','span','axis','basis']
 if(sample){
  at('Demo Inputs','C3','PHS-DEMO-V1')
  const labels=['ID','PHS record','Limit (kN)','Min. °C','Max. °C','Height (mm)','Depth (mm)','Shaft (mm)','DN','OD (mm)','Width (mm)','Span (mm)','Direction','Test reference']
  labels.forEach((label,j)=>at('Demo Inputs',String.fromCharCode(66+j)+'8',label))
 }
 const ids=new Set(definitions.flatMap(d=>d.fields.map((_,i)=>fieldId(d,i))))
 const scheduled:string[][]=[]
 for(let r=8;r<=127;r++){
  const row=[...'CDEFGHIJKLM'].map(col=>at('Schedule',col+r))
  if(!row.some(Boolean))continue
  if(!ids.has(row[0]))throw Error('Unknown Schedule field ID in C'+r+'.')
  scheduled.push(row)
 }
 for(const [addr,v] of sheets.get('Schedule')!)if(/^[C-M]\d+$/.test(addr)&&Number(addr.slice(1))>127&&(v.value||v.formula))throw Error('Use the 120 schedule rows in the template.')
 return definitions.map((d,i)=>{
  at('Register','B'+(10+i),d.id);at('Register','C'+(10+i),d.code)
  at('Signoff','B'+d.sign,d.id);at('Signoff','C'+d.sign,d.code)
  const sign=[...'DEFGHIJK'].map(k=>at('Signoff',k+d.sign))
  if(/^\d{4,5}$/.test(sign[7]))sign[7]=new Date((Number(sign[7])-25569)*86400000).toISOString().slice(0,10)
  const answers=d.fields.map(([ask,unit],j)=>{
   const r=d.start+j
   at(d.sheet,'B'+r,fieldId(d,j));at(d.sheet,'C'+r,ask);at(d.sheet,'D'+r,unit)
   return [at(d.sheet,'F'+r),at(d.sheet,'G'+r)]
  })
  const extra:Record<string,string>={}
  if(sample){
   const n=9+i,allowed=inputs(d)
   at('Demo Inputs','B'+n,d.id);at('Demo Inputs','C'+n,d.code)
   keys.forEach((k,j)=>{
    const ref=String.fromCharCode(68+j)+n,v=at('Demo Inputs',ref)
    if(Object.hasOwn(allowed,k))extra[k]=v
    else if(v)throw Error('Leave Demo Inputs '+ref+' empty for '+d.code+'.')
   })
  }else if(sign[4].includes('Simulation only')||answers.some(a=>a[1].startsWith('Demo only')))throw Error('Simulated entries belong in Demo mode.')
  const parsed=workbookSchema.safeParse({file:file.name,digest,id:d.id,answers,sign,rows:scheduled.filter(x=>x[0].startsWith(d.id+'.')),extra,...(sample?{simulation:'PHS-DEMO-V1'}:{})})
  if(!parsed.success)throw Error('Check '+d.code+' for text longer than 1,200 characters or an invalid file name.')
  return parsed.data
 })
}
