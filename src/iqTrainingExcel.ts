import type {CellObject,Row} from 'write-excel-file/browser'
import {caseIDs,modeName,modes,stampIST,totals,trainingRows,type TrainingSnapshot} from './iqTraining'

type Value=string|number
const pct=(n:number):CellObject=>({value:n,format:'0.0%',align:'right'})
const sheet=(name:string,caption:string,note:string,labels:string[],widths:number[],values:(Value|CellObject)[][])=>{
 const band=(value:string,bg:string,fg:string,sz:number,height:number):Row=>[
  {value,fontSize:sz,fontWeight:'bold',backgroundColor:bg,textColor:fg,height,alignVertical:'center',columnSpan:labels.length,indent:1},
  ...Array(labels.length-1).fill(null)
 ]
 const data:Row[]=[
  band('PHS SupportIQ   /   '+name,'#103750','#FFFFFF',17,36),
  band(caption,'#E0F3F0','#075850',10,23),
  band(note,'#EFF5FA','#294C63',10,23),
  labels.map(value=>({value,fontSize:10,fontWeight:'bold',textColor:'#FFFFFF',backgroundColor:'#115E62',height:27,alignVertical:'center',indent:1}))
 ]
 for(const [i,row] of values.entries()){
  data.push(row.map((v,k)=>{
   const obj:CellObject=typeof v==='string'?{value:v,type:String}:typeof v==='number'?{value:v,type:Number}:v
   const done=v==='Completed'||v==='Complete',pending=v==='Pending'||v==='Steps pending'
   return {...obj,alignVertical:'center',fontSize:10,height:22,
    backgroundColor:done?'#DDF4E9':pending?'#FFF1DC':i%2?'#F0F6FA':'#FFFFFF',
    textColor:done?'#005942':pending?'#854611':'#19384F',...(k===0||done||pending?{fontWeight:'bold' as const}:{})}
  }))
 }
 return {sheet:name,data,columns:widths.map(width=>({width})),stickyRowsCount:4,stickyColumnsCount:2,
  showGridLines:false,orientation:'landscape' as const,autoFilter:{from:{row:4,column:1},to:{row:data.length,column:labels.length}}}
}
export async function trainingWorkbook(snapshot:TrainingSnapshot){
 const write=(await import('write-excel-file/browser')).default
 const rows=trainingRows(snapshot)
 const caption='Director report    ·    Demo workspace v'+snapshot.version+'    ·    '+stampIST(snapshot.asOf)+' IST    ·    Saved training activity only'
 const overview=modes.flatMap(mode=>snapshot.roles.map(role=>{
  const group=rows.filter(r=>r.mode===mode&&r.role===role),t=totals(group)
  return [role,modeName(mode),...caseIDs.map(job=>{
   const row=group.find(r=>r.job===job)!
   return row.total?row.done+' / '+row.total:'Not loaded'
  }),t.done,t.pending,t.total,t.total?pct(t.ratio):'—',t.complete,stampIST(t.updated)]
 }))
 const details=rows.map(r=>[r.role,modeName(r.mode),r.job,r.status,r.done,r.pending,r.total,
   r.total?pct(r.done/r.total):'—',r.saved?.title||'—',r.next?.title||'—',stampIST(r.updated)])
 const steps=rows.flatMap(r=>r.steps.map(s=>[r.role,modeName(r.mode),r.job,s.number,s.title,s.done?'Completed':'Pending',s.by||'All roles',r.saved?.id===s.id?'Saved position':'']))
 return write([
  sheet('Overview',caption,'Enquiry columns show completed steps / assigned steps. Each login has a separate row for each tour mode.',
   ['User role','Tour','22925','23495','23924','Completed','Pending','Assigned','Progress','Tours complete','Last saved (IST)'],
   [22,23,15,15,15,17,16,16,16,22,26],overview),
  sheet('Enquiries',caption,'Earlier bookmarks show where a user stopped. Steps without completion evidence are pending. Replaying a tour preserves earned steps.',
   ['User role','Tour','Enquiry','Status','Completed','Pending','Assigned','Progress','Saved position','First pending step','Last saved (IST)'],
   [22,23,15,24,17,16,16,16,49,49,26],details),
  sheet('Steps',caption,'Next credits the current step. Finish credits the quiz. Filters let you isolate one user, enquiry, tour or completion status.',
   ['User role','Tour','Enquiry','Step','Guided step','Status','Step owner','Bookmark'],
   [22,23,15,12,51,19,22,24],steps)
 ]).toBlob()
}
