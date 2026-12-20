import {geoReady} from './exchange.ts'
import {massSource} from './materials.ts'
import {checkCases} from './engineering.ts'
import {jsPDF} from 'jspdf'
import {type Design,type Part,linework,bounds} from './drawing.ts'
import {components,bill,checks} from './materials.ts'

import {drawingType} from './coordination.ts'
import {projectView} from './views.ts'
export {projectView}

function clean(s:string){return s.replace(/₹/g,'INR ').replace(/[–—]/g,'-').replace(/[^\x20-\xff]/g,'?')}
export type PaperMark={kind:'line'|'rect'|'circle'|'text',x:number,y:number,w:number,h:number,color:string,weight:number,caption?:string,bold?:boolean}
export function pdfSheet(d:Design,preview?:PaperMark[][],existing?:jsPDF){
 const doc=existing??new jsPDF({orientation:'landscape',format:'a4',unit:'mm',compress:true})
 if(existing)doc.addPage()
 const first=doc.getNumberOfPages()
 let color='#163659',weight=.2
 function record(mark:PaperMark){
  if(!preview)return
  const index=doc.getCurrentPageInfo().pageNumber-1
  ;(preview[index]??=[]).push(mark)
 }
 const pen={
  setDrawColor(c:string){color=c;doc.setDrawColor(c)},
  setLineWidth(w:number){weight=w;doc.setLineWidth(w)},
  line(x:number,y:number,w:number,h:number){doc.line(x,y,w,h);if(preview)record({kind:'line',x,y,w,h,color,weight})},
  rect(x:number,y:number,w:number,h:number){doc.rect(x,y,w,h);if(preview)record({kind:'rect',x,y,w,h,color,weight})},
  circle(x:number,y:number,w:number){doc.circle(x,y,w);if(preview)record({kind:'circle',x,y,w,h:0,color,weight})}
 }
 const parts=components(d),rows=bill(d,parts)
 const ink=d.frame==='Compact'?'#1f2730':d.frame==='Client'?'#13625b':'#123854'
 const title=d.company||'Owner pending',log=checks(d)
 const text=(x:number,y:number,t:string,w=285,size=8,bold=false)=>{
  doc.setFont('helvetica',bold?'bold':'normal');doc.setTextColor(ink);doc.setFontSize(size)
  let s=clean(t)
  if(doc.getTextWidth(s)>w){while(s&&doc.getTextWidth(s+'...')>w)s=s.slice(0,-1);s+='...'}
  doc.text(s,x,y)
  if(preview)record({kind:'text',x,y,w,h:size*25.4/72,caption:s,color:ink,bold,weight:0})
 }
 function frame(){
  if(d.s.watermark?.trim()){
   const caption=clean(d.s.watermark.trim()).slice(0,48)
   doc.setTextColor('#dce3eb');doc.setFont('helvetica','bold');doc.setFontSize(32)
   const height=32*25.4/72*Math.min(1,198/doc.getTextWidth(caption))
   doc.setFontSize(height*72/25.4);doc.text(caption,148.5,110,{align:'center'})
   if(preview)record({kind:'text',x:148.5-doc.getTextWidth(caption)/2,y:110,color:'#dce3eb',caption,bold:true,h:height,w:198,weight:0})
  }
  pen.setDrawColor(ink);pen.setLineWidth(.32);pen.rect(6,6,285,198)
  pen.line(6,17,291,17);pen.line(6,180,291,180)
  if(d.frame==='Client'){
   text(10,13,d.client||'Client pending',78,10,true);text(91,13,d.title,128,10,true)
   pen.line(88,6,88,17);pen.line(221,6,221,17)
  }else if(d.frame==='Compact'){
   text(10,13,[d.drawing,d.tag,d.title].filter(Boolean).join(' / '),210,9,true)
  }else{text(10,13,title,95,11,true);text(109,13,d.title,110,10,true)}
  text(224,13,d.stage||'Work in progress',63,9,true)
  for(const x of [84,161,226])pen.line(x,180,x,204)
  const box=(x:number,w:number,t:string[])=>t.forEach((s,n)=>text(x,185+5*n,s,w,n===0?8:7,n===0))
  box(9,73,[d.frame==='Client'?title:d.client||'Client pending',d.frame==='Compact'?title+' / '+d.system:d.system,'Grid '+d.grid,'North '+d.orientation+'° · '+(geoReady(d)?'EPSG '+d.wkid:'Local')])
  box(87,70,[d.drawing||'Drawing number pending','Tag '+d.tag,'Rev '+(d.revision||'-')+'   Issue '+(d.issue||'-'),'A4   ·   Dimensions in mm   ·   EN'])
  box(164,59,['Prepared by '+(d.drawn||'-'),'Checked by '+(d.checked||'-'),'Approval person '+(d.approver||'-'),d.discipline||'Discipline pending'])
  box(229,58,['NOT FOR FABRICATION',drawingType,'Review copy',''])
 }
 function grid(cols:number[],top:number,step:number,count:number){
  pen.setDrawColor('#7792ac');pen.setLineWidth(.14)
  for(const x of cols)pen.line(x,top,x,top+step*count)
  for(let i=0;i<=count;i++)pen.line(cols[0],top+i*step,cols.at(-1)!,top+i*step)
 }
 function view(x:number,y:number,w:number,h:number,caption:string,v:Part[],labels=false){
  pen.setDrawColor('#8096a6');pen.setLineWidth(.16);pen.rect(x,y,w,h)
  const b=bounds(v),left=Math.min(b.left,...(labels?d.marks||[]:[]).flatMap(m=>[m.x,m.u])),right=Math.max(b.right,...(labels?d.marks||[]:[]).flatMap(m=>[m.x,m.u]))
  const top=Math.min(b.top,...(labels?d.marks||[]:[]).flatMap(m=>[m.y,m.v])),bottom=Math.max(b.bottom,...(labels?d.marks||[]:[]).flatMap(m=>[m.y,m.v]))
  const scale=Math.max(1,Math.ceil(Math.max((right-left)/(w-25),(bottom-top)/(h-25))))
  const X=(a:number)=>x+w/2+(a-(left+right)/2)/scale,Y=(a:number)=>y+h/2+(a-(top+bottom)/2)/scale
  text(x+2,y+4.5,caption+'  1:'+scale,w-7,7,true)
  pen.setDrawColor(ink);pen.setLineWidth(.19)
  v.forEach((p,i)=>{
   for(const [a,b,c,e] of linework(p))pen.line(X(a),Y(b),X(c),Y(e))
   if(labels){
    const ref=rows.find(b=>b.refs.includes(i))!.idx
    const pos=y+10+(h-20)*(i+.5)/v.length
    pen.line(X(p.x),Y(p.y),x+w-9,pos);pen.circle(x+w-6,pos,3)
    text(x+w-7.6,pos+.7,String(ref),5,6,true)
   }
  })
  if(labels)for(const m of d.marks||[]){
   if(m.kind!=='Note')pen.line(X(m.x),Y(m.y),X(m.u),Y(m.v))
   text(X(m.x),Y(m.y)-1,m.kind==='Dimension'?Math.hypot(m.u-m.x,m.v-m.y).toFixed(1)+' mm':m.text,Math.max(8,x+w-X(m.x)),7)
  }
  pen.setDrawColor('#6e8b9a');pen.line(X(b.left),Y(b.bottom)+4,X(b.right),Y(b.bottom)+4)
  text(x+2,y+h-2,(b.right-b.left).toFixed(1)+' × '+(b.bottom-b.top).toFixed(1)+' mm',w-3,7)
 }
 frame()
 view(9,20,100,156,'ELEVATION',parts,true)
 view(111,20,71,76,'SIDE',projectView(parts,true))
 view(111,98,71,78,'PLAN · '+(d.grid||'Grid pending'),projectView(parts))
 const a=(Number(d.orientation)||0)*Math.PI/180,s=Math.sin(a),c=Math.cos(a)
 pen.setDrawColor(ink);pen.line(172,111,172+6*s,111-6*c)
 for(const o of [-.48,.48])pen.line(172+6*s,111-6*c,172+6*s-2*Math.sin(a+o),111-6*c+2*Math.cos(a+o))
 text(171+8*s,112-8*c,'N',5,7,true)
 text(185,24,'DESIGN INPUTS',100,8,true)
 const params=[d.s.load+' '+d.s.unit+' · Travel '+d.s.move+' mm '+d.s.direction,'DN '+d.s.nb+' · OD '+d.od+' mm · '+d.s.temp+' °C','Span '+d.span+' mm · Insulation '+d.insulation+' mm','Hydrotest '+d.hydro+' kN · Shift '+d.offset+' mm','E '+(d.east??'-')+'   N '+(d.north??'-')+'   EL '+(d.elevation??'-')+' m']
 params.forEach((t,i)=>text(185,29+4.4*i,t,101,7))
 const compact=[185,195,243,255,287]
 grid(compact,51.5,4.8,1+Math.min(9,rows.length))
 ;['Item','Part number','Qty','Grade'].forEach((h,i)=>text(compact[i]+.8,54.9,h,compact[i+1]-compact[i]-1,7,true))
 rows.slice(0,9).forEach((b,i)=>[String(b.idx),b.label,String(b.qty),b.material||'-'].forEach((v,j)=>text(compact[j]+.8,59.7+i*4.8,v,compact[j+1]-compact[j]-1.4,7)))
 if(rows.length>9)text(185,103,'Full parts list on following sheets',99,7)
 const notes=[...checkCases(d,parts),...log,d.notes,...rows.filter(b=>b.mass!=null).map(b=>'Item '+b.idx+' unit mass ('+massSource(b,d)+') '+b.mass+' kg, total '+Number((b.mass!*b.qty).toFixed(5))+' kg.')].filter(Boolean).flatMap(t=>{doc.setFontSize(7);return doc.splitTextToSize(clean(t),99) as string[]})
 text(185,110,'SPECIAL NOTES',98,8,true)
 notes.slice(0,15).forEach((t,i)=>text(185,115+i*4,t,101,7))
 function addPage(t:string){doc.addPage();frame();text(10,24,t,265,9,true)}
 for(let i=15;i<notes.length;i+=33){addPage('SPECIAL NOTES / CONTINUED');notes.slice(i,i+33).forEach((s,j)=>text(10,31+j*4,s,268,8))}
 for(let i=0;i<rows.length;i+=23){
  addPage('PARTS LIST · '+d.tag)
  const cols=[10,22,65,119,155,203,215,227,255,287]
  grid(cols,27,5.9,1+Math.min(23,rows.length-i))
  const line=(values:string[],y:number,bold=false)=>values.forEach((t,j)=>text(cols[j]+1,y,t,cols[j+1]-cols[j]-2,7,bold))
  line(['Item','Part number','Description','Project grade','W × H × D mm','Qty','Unit','Rate INR','Total INR'],31,true)
  rows.slice(i,i+23).forEach((v,j)=>{
   line([String(v.idx),v.label,v.name,v.material||'-',v.extra==null?v.dimensions:'Additional',String(v.qty),'No.',v.price?.toFixed(2)||'-',v.price==null?'-':(Math.round(v.qty*v.price*100)/100).toFixed(2)],37+j*5.9)
  })
  text(172,175,'Priced items only · INR '+rows.reduce((a,b)=>a+Math.round((b.price??0)*b.qty*100)/100,0).toFixed(2),110,8,true)
 }
 const referenced=rows.filter(b=>b.reference)
 for(let i=0;i<referenced.length;i+=7){
  const inline=rows.length<=7
  if(!inline)addPage('PHS REFERENCES · '+d.tag)
  let y=inline?39+rows.length*5.9:30
  text(10,y,'CATALOGUE REFERENCES · Confirm the project grade separately. Rates in N/mm. Page numbers refer to the PDF.',275,8,true)
  y+=6
  for(const b of referenced.slice(i,i+7)){
   const r=b.reference!
   text(10,y,'['+b.idx+'] '+r.scope,49,7,true)
   text(61,y,r.grade||'Confirm grade',41,7,true)
   text(105,y,r.source,34,7)
   if(r.rate)text(61,y+4,r.rate+' N/mm · PHS 2020 p. '+r.ratePage,73,7,true)
   doc.setFontSize(7)
   const lines=doc.splitTextToSize(clean(r.note),144) as string[]
   lines.forEach((line,k)=>text(141,y+4*k,line,145,7))
   y+=Math.max(2,lines.length)*4+3
  }
 }
 for(let i=first;i<=doc.getNumberOfPages();i++){doc.setPage(i);text(229,200,'Sheet '+(i-first+1)+' / '+(doc.getNumberOfPages()-first+1),58,7)}
 return doc
}
