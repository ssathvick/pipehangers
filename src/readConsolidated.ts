import {openSheets} from './readReturn.ts'
import {stamp,details,letter} from './templateCheck.ts'
import {index21,type Package21} from './consolidated.ts'
import {definitions,inputs} from './workbookRules.ts'
import {keys,type Schedule} from './familyRules.ts'

export async function readConsolidated(file:File,room:string):Promise<Package21>{
 const {at,sheets,digest}=await openSheets(file)
 const missing=index21.filter(t=>!sheets.has(t.name)).map(t=>t.name)
 if(missing.length||sheets.size!==21)throw Error('Use the 21-sheet consolidated workbook. '+(missing.length?'Missing sheets: '+missing.join(', '):'Remove additional sheets.'))
 const pkg:Package21={file:file.name,room,digest,tabs:[],extra:{},sizes:[]}
 for(const [i,t] of index21.entries()){
  const sheet=sheets.get(t.name)!
  const rows=i?t.ids.map((id,j)=>{
   at(t.name,'B'+(j+8),id)
   return [id,...t.labels.map((_,n)=>at(t.name,letter(t.from+n)+(j+8)))]
  }):[details.map(k=>at(t.name,k))]
  // Cached statuses, links and spreadsheet formulas are never used as approvals.
  if(await stamp(t,sheet)!==t.stamp)throw Error(t.name+' has changed headings, source data or extra entries. Keep the original layout and enter values in yellow cells only.')
  pkg.tabs.push({name:t.name,stamp:t.stamp,rows})
 }
 // Optional structured rows in Variants remove the need for a second file.
 for(const [,id,family,item,,,,,service,field,value,,,ref] of pkg.tabs[17].rows){
  if(!id)continue
  if(field==='PHS22'){
   const row=[item,service,...value.split('|').map(x=>x.trim()),ref]
   if(row.length!==keys.length)throw Error(id+' needs all 13 size and service values in Variants.')
   pkg.sizes.push({id:family,row:Object.fromEntries(keys.map((k,i)=>[k,row[i]])) as Schedule})
  }
  const def=definitions.find(d=>id===d.id)
  if((def&&Object.hasOwn(inputs(def),field))||(/^G\d{3}$/.test(id)&&['axis','width','depth','height','span'].includes(field))){
   const group=pkg.extra[id]??={}
   if(Object.hasOwn(group,field))throw Error('Duplicate '+field+' on Variants for '+id)
   group[field]=value
  }
 }
 return pkg
}
