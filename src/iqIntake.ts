import {strFromU8} from 'fflate'
import {selectedZip,type Grid} from './iqValidation.ts'
import {columns,extractFile,fromText} from './iqFiles.ts'
import type {Job} from './supportIQ.ts'

export type Mail={subject:string,body?:string,html?:string,contact:string,thread:string,files:File[],omitted:number}
export type Source={name:string,text:string,mail?:Mail,confidence?:number,note?:string,evidence?:Grid,image?:string}
const textOnly=(html:string)=>html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
 .replace(/<(?:br|\/p|\/tr|\/div)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&')
export async function readEmail(file:File):Promise<Mail>{
 if(file.size>24e6)throw Error('Limit exported mail to 24 MB.')
 const raw=await file.arrayBuffer()
 if(/\.msg$/i.test(file.name)){
  const worker=new Worker(new URL('./iqMsg.worker.ts',import.meta.url),{type:'module'})
  let timer:number|undefined
  try{return await new Promise<Mail>((resolve,reject)=>{
   timer=window.setTimeout(()=>reject(Error('Outlook reader timed out. Try EML.')),20000)
   worker.onerror=()=>reject(Error('MSG unavailable. Try EML.'))
   worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data)
   worker.postMessage(raw,[raw])
  })}finally{window.clearTimeout(timer);worker.terminate()}
 }
 const PostalMime=(await import('postal-mime')).default
 const m=await PostalMime.parse(raw)
 const files=m.attachments.slice(0,32).map((a,i)=>new File([a.content as ArrayBuffer],a.filename||'attachment-'+(i+1),{type:a.mimeType}))
 return {files,omitted:Math.max(0,m.attachments.length-32),body:m.text,html:m.html,subject:m.subject||'',contact:m.from?.address||m.from?.name||'',thread:m.inReplyTo||m.messageId||''}
}
export const supported=/\.(pdf|docx|csv|xlsx|tsv|txt|dxf|jpg|jpeg|png)$/i
export async function tenderZip(f:File){
 if(f.size>24e6)throw Error('Use a ZIP under 24 MB.')
 const listing:string[]=[]
 const items=selectedZip(new Uint8Array(await f.arrayBuffer()),name=>{
  if(name.endsWith('/'))return false
  if(listing.length>=100)throw Error('Use a smaller tender ZIP.')
  listing.push(name)
  return supported.test(name)
 },24000000)
 return listing.map(n=>new File(items[n]?[new Uint8Array(items[n])]:[],n.split(/[\\/]/).at(-1)||'File'))
}
export async function readSource(f:File,page:number,scan:boolean,progress:(s:string)=>void):Promise<Source>{
 const name=f.name
 if(!f.size||f.size>24e6)throw Error('Choose a readable file of up to 24 MB.')
 if(/\.(eml|msg)$/i.test(name)){
  const mail=await readEmail(f)
  return {name,mail,text:(mail.subject+'\n'+(mail.body||textOnly(mail.html||''))).slice(0,180000)}
 }
 if(!supported.test(name))throw Error('Unsupported attachment. Open a PDF, DOCX, XLSX, text, DXF, PNG or JPEG.')
 if(scan&&/\.pdf$/i.test(name)||/\.(png|jpe?g)$/i.test(name)){
  const data=await (await import('./iqOCR.ts')).ocr(f,page,progress)
  return {name:name+(/\.pdf$/i.test(name)?' · p'+page:''),...data,note:'English OCR • Verify digits, signs, headings and units against the image.'}
 }
 if(/\.docx$/i.test(name)){
  const xml=selectedZip(new Uint8Array(await f.arrayBuffer()),n=>n==='word/document.xml',12e6)['word/document.xml']
  if(!xml)throw Error('Missing DOCX body.')
  const raw=strFromU8(xml)
  if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('Unsupported XML content.')
  const doc=new DOMParser().parseFromString(raw,'application/xml')
  if(doc.querySelector('parsererror'))throw Error('Malformed DOCX.')
  const parts=(el:Document|Element,key:string)=>Array.from(el.getElementsByTagNameNS('*',key))
  const lines=parts(doc,'p').map(p=>parts(p,'t').map(t=>t.textContent).join(''))
  const rows=parts(doc,'tr').map(row=>parts(row,'tc').map(cell=>parts(cell,'t').map(s=>s.textContent).join('')).join('\t'))
  return {name,text:[...lines,...rows].join('\n').slice(0,180000),note:'Word body and tables. Embedded scans require separate OCR.'}
 }
 if(/\.(txt|csv|tsv)$/i.test(name))return {name,text:(await f.text()).slice(0,180000)}
 const text=await extractFile(f)
 return {name,text:text.slice(0,180000),note:/\.xlsx$/i.test(name)?'First worksheet only.':/\.pdf$/i.test(name)?'Text layer up to 120 pages. For scans, select a page and run OCR.':''}
}

function dateISO(s:string){
 const a=s.split(/[./-]/)
 if(a[0].length!==4)a.reverse()
 const d=a.map(v=>v.padStart(2,'0')).join('-')
 return /^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().startsWith(d)?d:''
}
export function analyseSource(text:string){
 const fields:Grid=[['Review item','Extracted evidence','Source']]
 const rules:[string,RegExp][]=[
  ['Enquiry',/\b(?:enquir[yi]|inquiry|rfq|rfx|tender|quotation|request for quotation)\b/i],
  ['Deadline',/\b(due|deadline|submit by|closing|last date|submission date|bid end)\b/i],
  ['Engineering',/\b(load|travel|hydrotest|movement|kgf|spring rate|temperature|insulation|mm|kN)\b/i],
  ['Drawing',/\b(drawing|drg|gad|pj0711?)\b/i],['Compliance',/\b(deviation|clause|6498|shall|specification)\b/i],
  ['Inspection & finish',/\b(itp|qap|inspection|coating|dft|paint\w*|z1b|n11pjcs24)\b/i],
  ['Commercial',/\b(price|delivery|warranty|guarantee|ld|liquidated damages|freight|validity|payment)\b/i],
  ['Order',/\b(po|purchase order|work order|amendment)\b/i]
 ]
 const due=new Set<string>(),numbers=new Set<string>()
 let page=''
 for(const [i,row] of text.split(/\r?\n/).entries()){
  if(/^Page \d+$/i.test(row.trim()))page=row.trim()+' / '
  const line=row.trim().replace(/\s+/g,' ')
  if(!line)continue
  for(const [label,re] of rules){
   if(!re.test(line))continue
   if(fields.length<501)fields.push([label,line.slice(0,500),page+'line '+(i+1)])
   if(label==='Deadline')for(const token of line.match(/\b(?:\d{4}[./-]\d\d?[./-]\d\d?|\d\d?[./-]\d\d?[./-]\d{4})\b/g)||[]){
    const d=dateISO(token);if(d)due.add(d)
   }
   if(label==='Enquiry')for(const ref of line.match(/\b\d{5}\b/g)||[])numbers.add(ref)
  }
 }
 return {fields,dates:[...due],numbers:[...numbers]}
}
export function candidateTable(text:string){
 const lines=text.trim().split(/\r?\n/)
 const header=lines.findIndex(l=>/\bTag\b/i.test(l)&&/hot[_ ]?(?:kgf|kn|n)\b/i.test(l))
 if(header<0)return text
 const list=lines.slice(header)
 // Leave partial or ambiguous OCR rows visible for correction. Never backfill engineering values.
 if(!/[,\t;]/.test(list[0]))return list.map(s=>s.trim().split(/\s+/).join('\t')).join('\n')
 return list.join('\n')
}
export function proposal(text:string,meta:Partial<Job>){
 if(/\bCHECK\b/.test(text))throw Error('Resolve the marked OCR cells first.')
 return fromText(candidateTable(text),meta)
}
export function normalized(j:Job):Grid{
 return [columns,...j.lines.map(l=>[l.tag,l.qty,l.kind,l.mount,l.hot,l.travel,l.dn,l.temp,l.ins,l.span,l.tare,l.x,l.z,l.hydro,l.cold,l.clientRate])]
}
