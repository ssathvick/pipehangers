import {phsHolds,releaseChecks,changes,correspondence,offerID,finishCheck} from './iqProcess.ts'
import {zipSync,strToU8} from 'fflate'
import {jsPDF} from 'jspdf'
import {readTable,packDrawings} from './sets.ts'
import {toCSV,parseTable} from './register.ts'
import {rates} from './iqCost.ts'
import {projectPages,priceRestrictions} from './iqProjectPack.ts'
import {type Job,type Quote,validateJob,phases,round} from './supportIQ.ts'

export const columns=['Tag','Quantity','Kind','Mount','Hot_N','Travel_mm','DN','Temperature_C','Insulation_mm','Span_mm','Ancillary_kg','X_mm','Z_mm','Hydro_N','Cold_N','Client_rate_N_mm']
export const example=[columns,['DEMO-01','2','Variable','F1','1800','3.737','80','155','50','400','3.4','0.875','0','4000','1910','29.4']]
type Cell=string|number
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
export function scheduleRows(data:string[][]){
 const first=data.findIndex(r=>r.some(x=>norm(x||'')==='tag')&&r.some(x=>['hotn','hotkgf','hotkn'].includes(norm(x||''))))
 const title=data.findIndex(r=>r.some(x=>norm(x||'')==='nodeno')&&r.some(x=>norm(x||'')==='hotloadkg'))
 const tech=data.findIndex(r=>r.some(x=>norm(x||'').includes('phspltype'))&&r.some(x=>norm(x||'').includes('tagno')))
 if(first<0&&tech>=0){
  const b=data[tech].some(x=>norm(x||'').includes('clientlv'))
  return data.slice(tech+1).filter(r=>/^\d+$/.test(r[0]?.trim())&&r[1]?.trim()).map(r=>{
   const keys=b?[2,4,5,8,12,14,17,18,30,33,34,35,7]:[3,5,6,9,11,12,16,13,27,28,29,30,7]
   const [tag,qty,travel,hot,,rate,mount,size,span,dn,temp,ins,x]=keys.map(i=>r[i]?.trim())
   if(![tag,qty,travel,hot,mount,size,span,dn,temp,ins].every(Boolean)||!/^VS/.test(size))throw Error('Confirm the technical sheet layout and units.')
   return {tag,qty:+qty,kind:'Variable',mount,cold:b?+r[11]:0,clientRate:b?+r[13]/10:0,hot:+hot,travel:+travel,dn:+dn,temp:+temp,ins:+ins,span:+span,x:+x,refRate:+rate,refSize:size,origin:'Technical sheet line '+r[0]}
  })
 }
 if(first<0&&title>=0){
  const rows=data.slice(title+1).filter(r=>/^\d+$/.test(r[0]?.trim())&&r[1]?.trim())
  if(!rows.length)throw Error('No numbered Annexure A rows')
  return rows.map((r,i)=>{
   const type=({VSH:'Variable',CSH:'Constant',RH:'Rigid'} as Record<string,string>)[r[6]?.trim()]
   if(!type||![2,3,4,5,8,17,...type==='Rigid'?[]:[7]].every(k=>r[k]?.trim()&&Number.isFinite(+r[k])))throw Error('Review Annexure A line '+(i+1))
   return {tag:r[1],qty:+r[2],kind:type,mount:r[21]||r[16]||'Review',travel:type==='Rigid'?0:+r[7],hot:+r[8]*9.80665,cold:(+r[9]||0)*9.80665,hydro:(+r[10]||0)*9.80665,x:+r[11]||0,z:+r[12]||0,dn:+r[3],temp:+r[4],ins:+r[5],span:+r[17],clientRate:(+r[14]||0)*9.80665,origin:'Annexure A / '+r[0]+' / kgf converted to N'}
  })
 }
 if(first<0)throw Error('No supported schedule header. Use the CSV template, Annexure A or the document review box.')
 const headings=data[first].map(v=>norm(v||''))
 const factors:number[]=[]
 const indices=columns.map((k,i)=>{
  const key=norm(k),options:Record<string,number>={[key]:1}
  if(['hotn','coldn','hydron'].includes(key)){
   options[key.slice(0,-1)+'kgf']=9.80665
   options[key.slice(0,-1)+'kn']=1000
  }
  if(key==='clientratenmm'){options.clientratencm=.1;options.clientratekgfmm=9.80665}
  const found=headings.map((h,x)=>Object.hasOwn(options,h)?x:-1).filter(x=>x>=0)
  if(found.length>1)throw Error('Duplicate or conflicting units for '+k)
  factors[i]=options[headings[found[0]]]||1
  return found[0]??-1
 })
 return data.slice(first+1).filter(r=>r.some(v=>v?.trim())).map((r,i)=>{
  const cells=indices.map((k,i)=>{const v=r[k]?.trim()||'';return v&&factors[i]!==1?String(Number(v)*factors[i]):v})
  for(const [k,x] of cells.entries())if((k<10&&!x)||(![0,2,3].includes(k)&&x&&!Number.isFinite(+x)))throw Error('Check '+columns[k]+' at row '+(i+first+2))
  const [tag,qty,kind,mount,hot,travel,dn,temp,ins,span,tare,x,z,hydro,cold,clientRate]=cells
  return {tag,qty:+qty,kind,mount,hot:+hot,travel:+travel,dn:+dn,temp:+temp,ins:+ins,span:+span,tare:+tare,x:+x,z:+z,hydro:+hydro,cold:+cold,clientRate:+clientRate,origin:'Source row '+(i+first+2)+(factors.some(f=>f!==1)?' / converted to N and N/mm':'')}
 })
}
export function mailReference(text:string){
 const headers=text.split(/\r?\n\r?\n/,1)[0].replace(/\r?\n[ \t]+/g,' ')
 const get=(key:string)=>headers.split(/\r?\n/).find(x=>x.toLowerCase().startsWith(key+':'))?.slice(key.length+1).trim().slice(0,160)||''
 const contact=get('from'),thread=get('in-reply-to')||get('message-id'),subject=get('subject')
 if(!contact||!thread)throw Error('An exported email needs From and Message-ID headers.')
 return {contact,thread,subject}
}
export function reconcile(j:Job,text:string){
 const source=fromText(text,{number:j.number,client:j.client,project:j.project})
 const rows:(string|number)[][]=[['Tag','Field','Enquiry','Comparison file']]
 const key=(s:string)=>s.trim().toUpperCase()
 const get=(job:Job,tag:string)=>job.lines.find(l=>key(l.tag)===tag)
 for(const tag of new Set([...j.lines,...source.lines].map(l=>key(l.tag)))){
  const a=get(j,tag),b=get(source,tag)
  if(!a||!b){rows.push([tag,'Missing line',a?'Present':'Missing',b?'Present':'Missing']);continue}
  for(const k of ['qty','kind','mount','hot','travel','dn','temp','ins','span','tare','x','z','hydro','cold','clientRate'] as const){
   const x=a[k],y=b[k]
   if(typeof x==='number'&&typeof y==='number'?Math.abs(x-y)>1e-6:x!==y)rows.push([a.tag,k,x,y])
  }
 }
 return rows
}
export async function extractFile(file:File){
 if(file.size>24e6)throw Error('Select a file under 24 MB.')
 if(/\.pdf$/i.test(file.name)){
  const pdf=await import('pdfjs-dist')
  pdf.GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const task=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false} as any)
  const doc=await task.promise
  try{
   const lines:string[]=[]
   for(let i=1;i<=Math.min(120,doc.numPages);i++){
    const page=await doc.getPage(i),content=await page.getTextContent()
    lines.push('Page '+i)
    let row='',last:number|undefined
    for(const el of content.items)if('str'in el){
     const y=el.transform[5]
     if(last!==undefined&&Math.abs(last-y)>3){lines.push(row);row=''}
     row+=' '+el.str;last=y
    }
    lines.push(row)
    page.cleanup()
   }
   const text=lines.join('\n')
   // The base-mounted technical form has a stable row layout and printed units.
   const exported=lines.map(s=>s.trim().split(/\s{2,}/)).filter(r=>/^\d+$/.test(r[0])&&/^A\d{7,}$/.test(r[1]))
   if(exported.length&&/PHSPL/i.test(text)&&/N\/cm/i.test(text)&&exported.every(r=>r[15]?.toUpperCase()==='VARIABLE'&&/^VS[1-5]-\d+$/.test(r[18])&&r[17]==='F1'&&[4,5,7,8,11,13,21,24,25,26].every(i=>r[i]&&Number.isFinite(Number(r[i]))))){
    return [columns,...exported.map(r=>[r[2],r[4],'Variable',r[17],r[8],r[5],r[24],r[25],r[26],r[21],'',r[7],'','',r[11],String(+r[13]/10)])].map(r=>r.join('\t')).join('\n')
   }
   return text.slice(0,180000)
  }finally{await task.destroy()}
 }
 if(/\.dxf$/i.test(file.name)){
  const values=(await file.text()).split(/\r?\n/),lines:string[]=[]
  for(let i=0;i<values.length-1;i+=2)if(['1','3'].includes(values[i].trim()))lines.push(values[i+1].trim())
  const text=lines.join('\n')
   // The base-mounted technical form has a stable row layout and printed units.
   const exported=lines.map(s=>s.trim().split(/\s{2,}/)).filter(r=>/^\d+$/.test(r[0])&&/^A\d{7,}$/.test(r[1]))
   if(exported.length&&/PHSPL/i.test(text)&&/N\/cm/i.test(text)&&exported.every(r=>r[15]?.toUpperCase()==='VARIABLE'&&/^VS[1-5]-\d+$/.test(r[18])&&r[17]==='F1'&&[4,5,7,8,11,13,21,24,25,26].every(i=>r[i]&&Number.isFinite(Number(r[i]))))){
    return [columns,...exported.map(r=>[r[2],r[4],'Variable',r[17],r[8],r[5],r[24],r[25],r[26],r[21],'',r[7],'','',r[11],String(+r[13]/10)])].map(r=>r.join('\t')).join('\n')
   }
   return text.slice(0,180000)
 }
 return (await readTable(file)).map(row=>row.map(x=>x.replace(/[\n\r\t]+/g,' ')).join('\t')).join('\n')
}
export function fromText(text:string,meta:Partial<Job>){
 return validateJob({...meta,lines:scheduleRows(parseTable(text))})
}
export function saveIQ(name:string,file:string|Blob){
 const a=document.createElement('a')
 a.download=name;a.href=URL.createObjectURL(typeof file==='string'?new Blob([file],{type:'text/plain'}):file);a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),12000)
}
const money=(value:number)=>value.toLocaleString('en-IN',{maximumFractionDigits:2})
export function sheets(j:Job,q:Quote){
 const {blocked,unresolved}=priceRestrictions(j,q)
 const labels=['Tag','Qty','Kind','Mount','Hot N','Signed mm','Tare kg','Checked N','Archived','Screen','Rate N/mm','Cold N','Upper mm','Lower mm','Hydro N','DN','Temp C','Insulation mm','Span mm','Angle deg','Slider','Stack mm','Balance mm','Origin','Drawing']
 const rules:Cell[][]=[['Tag','4 deg offset limit mm','Resultant mm','X mm','Z mm','Axial limit mm','Lateral limit mm','Pedestal review','Clamp guidance only','Requested grade','Requested bolt','Bearing','Pipe material','Drawing','Checks']]
 const tech:Cell[][]=[labels],parts:Cell[][]=[['Tag','Part','Description','Total count','Unit mass kg','State']],prices:Cell[][]=[['Tag','Quantity','Unit INR','Extended INR','Demo review']],deviations:Cell[][]=[['Tag','Source','Project basis','Proposed','Deviation / review','Disposition','Document','Clause','Alternative']],cost:Cell[][]=[['Tag',...rates,'Unit cost','Basis','Control INR','Archive INR','Reference','Installed mm','Rod mm','Mass carried kg']]
 const qa:Cell[][]=[['Tag','Inspection / hold point','Evidence required','Release']],finish:Cell[][]=[['Tag','Painting requirement','Preparation','Make','Specified microns','Proposed microns','Review']],plates:Cell[][]=[['Tag','Code','Load N','Movement mm','Status']]
 for(const a of q.rows){
  const l=a.l,c=a.choice,status=a.design?'Preliminary':'HOLD'
  tech.push([l.tag,l.qty,l.kind,l.mount,l.hot,l.travel,a.calc?.mass??l.tare,round(a.gross),l.refSize,a.code||'HOLD',c?.k||'',c?.k?round(c.cold):'',c?.k?round(c.upper):'',c?.k?round(c.lower):'',round(a.testLoad),l.dn,l.temp,l.ins,l.span,round(a.angle),a.slider,round(a.stack),round(a.gap),l.origin,status])
  for(const b of a.parts)parts.push([l.tag,b.code,b.item,b.qty,b.mass||'Unverified',status])
  if(!a.parts.length)parts.push([l.tag,l.refSize,'Pending engineering - no inserted parts',0,'','HOLD'])
  prices.push(blocked.has(l.tag)?[l.tag,l.qty,'','','HOLD / Customer item cross-check']:[l.tag,l.qty,a.price,a.sale,[a.priceHold?'PRICE HOLD':'',a.design?'':'DRAWING HOLD'].filter(Boolean).join(' / ')||'Preliminary'])
  cost.push([l.tag,...a.values.map(round),a.unit,a.origin,a.control??'',l.control??'',a.evidence?.ref??'',a.calc?.height??'',a.calc?.rodLength??'',a.calc?.mass??''])
  for(const issue of a.issues)deviations.push([l.tag,l.origin,j.reserve+' mm per side / '+j.margin+'% both ends',a.code||'Hold',issue,l.note||'Open / demo only',l.spec.document||j.process.drawing,l.spec.clause||j.process.clauses,l.spec.alternative])
  qa.push([l.tag,j.inspectionPlan,'Material certificate, dimensions, hydrotest basis and load test','Pending PHS'])
  const p=j.process,g=a.geometry
  finish.push([l.tag,j.finish,p.preparation,p.paintMake,p.minimum||'Pending',p.coat||'Pending',finishCheck(p).join(' / ')||'Screened only'])
  rules.push([l.tag,g.offset==null?'N/A':round(g.offset),round(g.movement),l.x,l.z,l.spec.axialLimit||'Pending',l.spec.lateralLimit||'Pending',g.pedestal?'Required / confirm':'Review',g.grades.join(' or ')||'Refer to PHS',l.spec.option,l.spec.bolt,l.spec.bearing,l.spec.material,l.spec.arrangement,g.checks.join(' / ')])
  plates.push([l.tag,a.code||'Hold',round(a.gross),l.travel,status])
 }
 for(const k of ['packing','freight','testing','inspection','commission','other'] as const)prices.push([k,'','',j[k]])
 prices.push(['Total INR','','',unresolved?'HELD':q.sale])
 if(deviations.length===1)deviations.push(['All','','','','No automated exception. Confirm nil deviations with PHS.'])
 const confirmations:Cell[][]=[['Case','Tag','Decision','Demo','PHS disposition'],...phsHolds(j,q).map(h=>[h.id,h.tag,h.type,h.status,'HOLD'])]
 return {Technical:tech,Engineering:rules,'PHS confirmations':confirmations,BOM:parts,Deviations:deviations,'Price schedule':prices,'QAP and ITP':qa,Finish:finish,'Name plates':plates,Internal:cost}
}
export function offerPdf(j:Job,q:Quote){
 const {blocked,unresolved}=priceRestrictions(j,q)
 const pdf=new jsPDF({unit:'mm',format:'a4'})
 let y=0
 function page(){
  if(y)pdf.addPage()
  pdf.setFillColor(17,47,70);pdf.rect(0,0,210,28,'F');pdf.setTextColor(255);pdf.setFont('helvetica','bold');pdf.setFontSize(17)
  pdf.text('PHS   /   SupportIQ',15,13);pdf.setFontSize(10);pdf.text('DEMO ONLY     /     NOT FOR ISSUE OR MANUFACTURE',15,22)
  pdf.setTextColor(30,57,78);pdf.setFontSize(8);pdf.text(j.number+'   /   REV '+j.rev+'     |     '+phases[j.phase]+' in simulation',15,287);y=40
 }
 function line(s:string,bold=false){
  pdf.setFontSize(bold?12:10);pdf.setFont('helvetica',bold?'bold':'normal')
  for(const part of pdf.splitTextToSize(s.replace(/[^\x20-\x7E]/g,' '),178)){
   if(y>274){page();pdf.setFontSize(bold?12:10);pdf.setFont('helvetica',bold?'bold':'normal')}
   pdf.text(part,15,y);y+=bold?7:5
  }
  y+=2
 }
 page();line('Technical and commercial proposal   /   '+j.number+'   /   Revision '+j.rev,true)
 line(j.client+'   /   '+j.project+'   /   '+j.area)
 line(q.quantity+' supports on '+q.rows.length+' lines. '+q.held+' lines held from drawing generation. All selections and prices require independent approval.')
 if(phsHolds(j,q).length)line(phsHolds(j,q).length+' original decisions still require signed PHS confirmation. Demo approvals are temporary.',true)
 line(unresolved?'Offer total HELD / Reconcile customer item references':'Offer total   INR '+money(q.sale),true)
 const priceHolds=q.rows.filter(r=>r.priceHold).map(r=>r.l.tag)
 if(priceHolds.length)line('Price hold / included for demonstration only: '+priceHolds.join(', '),true)
 line(j.terms)
 line('Project checks',true);line('Working reserve '+j.reserve+' mm at both ends, load margin '+j.margin+'% and variation limit '+j.variation+'%. '+j.finish)
 line(j.inspectionPlan);line('Refer to the deviation list and hold register before review. Prices include separately listed extras.')
 line('Schedule   /   Quantity x price in INR',true)
 for(const r of q.rows)line(r.l.tag+'     '+(r.design?r.code:'HOLD - reference only')+'     '+(blocked.has(r.l.tag)?'HOLD / Customer item cross-check':r.l.qty+' x '+money(r.price)+' = '+money(r.sale)))
 return new Uint8Array(pdf.output('arraybuffer'))
}
export async function issuePack(j:Job,q:Quote,internal=false,rehearsal=false){
 if(!internal&&!rehearsal&&releaseChecks(j,q).length)throw Error('External issue blocked. Only a marked training copy is available.')
 if(j.phase<4||!j.basis||!j.decision)throw Error('Complete the simulated sign-off first.')
 const files:Record<string,Uint8Array>={},s=sheets(j,q)
 const put=(name:string,body:string)=>files[name]=strToU8(body)
 const lead='PHS SupportIQ DEMO ONLY - NOT FOR ISSUE / '+offerID(j)
 files['DEMO-Offer.pdf']=offerPdf(j,q)
 const write=(await import('write-excel-file/browser')).default
 const pages=Object.entries({...s,...projectPages(j,q)}).filter(([name])=>name!=='Internal'||internal)
 const excel=await write(pages.map(([name,rows])=>({sheet:name,data:[[lead],...rows].map(r=>r.map(v=>typeof v==='string'&&/^[=+@-]/.test(v)?"'"+v:v)),columns:rows[0].map(()=>({width:24}))}))).toBlob()
 files['DEMO-Schedules.xlsx']=new Uint8Array(await excel.arrayBuffer())
 for(const [name,rows] of pages)put(name+'.csv',toCSV([[lead],...rows]))
 const set=q.rows.flatMap(a=>a.design?[a.design]:[])
 if(set.length)files['DEMO-Drawings.zip']=new Uint8Array(await packDrawings(set).arrayBuffer())
 put('Read me.txt',[lead,j.client,j.project,j.terms,'No purchase, manufacturing or site release is authorised.','Review the deviation and inspection schedules.','Drawings omitted for '+q.held+' held lines.', 'Prices on hold in demo total: '+(q.rows.filter(r=>r.priceHold).map(r=>r.l.tag).join(', ')||'none')].join('\r\n'))
 put('Release checks.txt',[lead,...releaseChecks(j,q),'External release disabled in demo mode.'].join('\n'))
 if(internal){
  put('Changes.csv',toCSV([[lead],...changes(j,q)]))
  put('Activity.csv',toCSV([[lead],['Date','Revision','Role','Actor','Action','Detail','Reference','Owner','Date due','Amount INR'],...j.events.map(e=>[e.at,e.rev,e.role,e.by,e.kind,e.detail,e.ref,e.owner,e.due,e.amount??''])]))
  put('PO draft.txt',correspondence(j,q,'Order'))
  put('Planning.csv',toCSV([[lead],['Tag','Qty','Code','Rate N/mm','Status'],...q.rows.map(r=>[r.l.tag,r.l.qty,r.code,r.choice?.k||'',r.design?'Preliminary':'Held'])]))
  put('Contracts.txt',[lead,j.terms,j.po,j.wo,j.decision,...j.events.filter(e=>['PO discrepancy','Negotiation','Amendment'].includes(e.kind)).map(e=>e.detail)].join('\n'))
  put('Review history.csv',toCSV([[lead],['When','Role','Rev','Event'],...j.log.map(r=>[r.at,r.by,r.rev,r.what])]))
  put('Order acknowledgement.txt',[lead,'PO '+(j.po||'Awaiting PO'),'Work order '+(j.wo||'Pending'),j.handover,'Engineering / GAD and open deviations','Planning / spring list, lead times and reservations','Contracts / terms, agreed amendments and commercial review','Production remains on hold.'].join('\r\n'))
  put('Internal review.json',JSON.stringify({notice:lead,returns:q.rows.flatMap(a=>a.reply?[a.reply]:[]),rateCard:j.version,route:q.route,history:j.history,review:j.basis,approval:j.decision,questions:j.questions,estimate:q.mfg,contribution:q.contribution},null,2))
 }
 return new Blob([zipSync(files,{level:2}).buffer as ArrayBuffer],{type:'application/zip'})
}
