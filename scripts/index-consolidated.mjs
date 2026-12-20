import {DOMParser} from '@xmldom/xmldom'
import {readFileSync,writeFileSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import {openSheets} from '../src/readReturn.ts'
import {stamp,letter,offset} from '../src/templateCheck.ts'
globalThis.DOMParser=DOMParser
const bytes=readFileSync('public/PHS-Consolidated-Engineering-Return.xlsx')
const {sheets}=await openSheets(new File([bytes],'template.xlsx'))
const xml=unzipSync(bytes)
const ranges=['','G:P','H:P','H:K','H:K','J:X','P:Z','I:O','I:O','F:L','G:N','I:K','H:J','G:K','L:Z','S:Z','J:L','D:Q','D:P','D:N','D:L']
const summary=['','D','D','E','E','D','D','D','D','D','D','F','E','D','D','D','G','','','','']
const result=[]
for(const [name,sheet] of sheets){
 const i=result.length,at=k=>sheet.get(k)?.value||''
 const [from,to]=i?ranges[i].split(':').map(offset):[0,0]
 const ids=[],hint=[],select={}
 if(i){
  for(let row=8;at('B'+row);row++){
   ids.push(at('B'+row))
   if(summary[i])hint.push(at(summary[i]+row))
  }
  const doc=new DOMParser().parseFromString(strFromU8(xml['xl/worksheets/sheet'+(i+1)+'.xml']),'application/xml')
  for(const e of Array.from(doc.getElementsByTagNameNS('*','dataValidation'))){
   select[offset(e.getAttribute('sqref').split('8')[0])-from]=JSON.parse(e.textContent).split(',')
  }
 }
 const t={name,ids,hint,from,to,labels:i?Array.from({length:to-from+1},(_,n)=>at(letter(n+from)+'7')):[],select}
 result.push({...t,stamp:await stamp(t,sheet)})
}
writeFileSync('src/consolidatedIndex.json',JSON.stringify(result,null,1)+'\n')
console.log(result.map(x=>[x.name,x.ids.length].join(' ')).join(' / '))
