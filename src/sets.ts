import {zipSync,strToU8} from 'fflate'
import {adjustments,register,toCSV,parseTable} from './register.ts'
import {reviewReport,schedule,consolidate,workbookData} from './materials.ts'
import {drawingEntities} from './cad.ts'
import type {Design} from './drawing.ts'
import {designSchema} from './schema.ts'
import {ifc} from './exchange.ts'
import {pdfSheet} from './sheets.ts'
import type {Row} from 'write-excel-file/browser'

export async function readTable(file:File){
 if(file.size>3000000)throw Error('Limit the table to 3 MB.')
 if(!file.name.toLowerCase().endsWith('.xlsx'))return parseTable(await file.text())
 const {readSheet}=await import('read-excel-file/browser')
 const rows=await readSheet(file,1)
 return rows.map(row=>row.map(cell=>cell==null?'':cell instanceof Date?cell.toISOString().slice(0,10):String(cell)))
}
export function backup(set:Design[]){
 return JSON.stringify({format:'phs-drawing-set-1',drawings:set},null,2)
}
export function packet(set:Design[]){
 if(!set.length)throw Error('Select at least one drawing.')
 const doc=pdfSheet(set[0])
 for(const d of set.slice(1))pdfSheet(d,undefined,doc)
 return doc
}
export async function workbook(set:Design[],rows=register(set)){
 const write=(await import('write-excel-file/browser')).default
 const data:Row[]=rows.map((row,i)=>i?row:row.map(v=>({value:String(v),fontWeight:'bold',backgroundColor:'#123450',textColor:'#ffffff'})))
 return write([{sheet:'Drawing register',data,columns:rows[0].map((_,i)=>({width:i===28?70:20}))},{sheet:'Hanger adjustments',data:adjustments(set),columns:adjustments([])[0].map((_,i)=>({width:i===18?65:21}))},...workbookData(set)]).toBlob()
}
export function packDrawings(set:Design[]){
 const parts=set.flatMap((d,i)=>schedule(d).slice(i?1:0))
 const files:Record<string,Uint8Array>={'hanger-adjustments.csv':strToU8(toCSV(adjustments(set))),'drawing-set.phs.json':strToU8(backup(set)),'drawing-register.csv':strToU8(toCSV(register(set))),'parts.csv':strToU8(toCSV(parts)),'consolidated.csv':strToU8(toCSV(consolidate(parts)))}
 for(const [i,d] of set.entries()){
  const file=String(i+1).padStart(3,'0')+'-'+d.tag.replace(/[^\w-]/g,'_')
  files[file+'.dxf']=strToU8(drawingEntities(d,true))
  files[file+'.pdf']=new Uint8Array(pdfSheet(d).output('arraybuffer'))
  files[file+'-review.json']=strToU8(JSON.stringify(reviewReport(d),null,2))
  files[file+'.ifc']=strToU8(ifc(d))
 }
 return new Blob([zipSync(files,{level:4}).buffer as ArrayBuffer],{type:'application/zip'})
}
export function revise(d:Design,edits:Record<string,string>,suffix:string){
 const next={...d,s:{...d.s}}
 for(const k of ['title','system','client','revision','company','checked','drawn'] as const)if(edits[k]?.trim())next[k]=edits[k].trim()
 for(const k of ['watermark','coating','services','weld'])if(edits[k]?.trim())next.s[k]=edits[k].trim()==='-'?'':edits[k].trim()
 next.tag+=suffix
 const parsed=designSchema.safeParse(next)
 if(!parsed.success)throw Error('One or more fields exceed the project limits.')
 return parsed.data as Design
}
