import titles from './publicationTitles.json' with {type:'json'}
import {documents,type Product} from './catalog.ts'
import {appTitles,sections,applicationNames,applicationPaths} from './navigation.ts'
import {canSize,linkedFigure,profile} from './accessories.ts'

export const compareLimit=3
export function chosen<T extends {id:string}>(ids:string[],available:Map<string,T>){
 return [...new Set(ids)].flatMap(id=>{const item=available.get(id);return item?[item]:[]}).slice(0,compareLimit)
}
export const comparisonPath=(ids:string[])=>'#compare/'+ids.slice(0,compareLimit).map(encodeURIComponent).join(',')
export function parseComparison(token:string){
 try{return token.split(',').slice(0,compareLimit).map(decodeURIComponent)}catch{return []}
}
export const fitOnly=(id:string)=>profile(id).first?.fit===true
export function scope(id:string){
 return !canSize(id)?'Engineering hold':fitOnly(id)?'Dimensional fit only':id.startsWith('CGS-')?'Vertical bearing only':'Preliminary sizing'
}
export function needed(p:Product){
 if(!canSize(p.id))return ''
 if(linkedFigure(p.id)){
  const {first:r,axes}=profile(p.id)
  return [!r.fit&&'Load',r.r&&'Thread size',r.nb&&'Nominal bore',r.refs&&'Rod centres',r.flange&&'Flange width',r.pin&&'Strut size',r.radii&&'Bend radius',(r.height||r.adjust)&&'Height',(r.lag!=null||r.ins)&&'Insulation',r.temp&&'Temperature',axes.length>1&&'Force direction'].filter(Boolean).join(' · ')
 }
 return ['Load, travel, direction and mounting','Load, travel and orientation','Load and pin spacing','Load, bore and service conditions','Load, bore and temperature','Load, movement and temperature','Load, bore, insulation and temperature','Load and rod type','Load and deflection'][p.mode]||''
}
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const topics:Record<string,string>={selector:'size selection calculate load movement travel',projects:'sign in cloud reopen',factory:'virtual 3d tour manufacturing',draw:'drawing layout parts bom',cad:'autocad revit 3d ifc bom dwg dxf link',compare:'compare products side by side',contact:'email phone enquiry quote sales',resources:'pdf downloads',manuals:'installation erection support',search:'pdf pages charts tables'}
const fullTitles:Record<string,string>=Object.assign({},...Object.values(titles))
const library=documents.map(d=>({...d,title:fullTitles[d.file]||d.title}))
export function searchSite(q:string){
 const terms=normalize(q).split(' ').filter(Boolean)
 const matches=(v:string)=>terms.length>0&&terms.every(t=>normalize(v).includes(t))
 const topicsByIndustry=applicationNames.flatMap((label,i)=>matches(label+' '+['thermal steam plant','refinery petrochemical','cryogenic cold gas','shock vibration seismic'][i])?[{href:'#applications/'+applicationPaths[i],label}]:[])
 const pages=topicsByIndustry.concat(Object.entries({...appTitles,...sections}).filter(([id,label])=>id!=='manage'&&matches(label+' '+(topics[id]||''))).map(([id,label])=>({href:'#'+id,label})))
 const docs=library.filter(d=>matches([d.title,d.group,d.file,d.group==='Manuals'?'installation erection':''].join(' ')))
 return {pages,docs}
}
export const quickTasks=[
 {id:'VS',name:'Variable hanger',mode:0,other:'move',label:'Vertical travel',min:0},
 {id:'H1',name:'Constant hanger',mode:1,other:'move',label:'Vertical travel',min:0},
 {id:'RS',name:'Rigid strut',mode:2,other:'length',label:'Pin spacing',min:1},
 {id:'PA2',name:'Two-bolt clamp',mode:3,other:'nb',label:'Nominal bore',min:1}
]
export type Quick={id:string,values:Record<string,string>}
// Keep design loads in memory. Shared links contain only public figure IDs.
let pending:Quick|undefined
export function stageQuick(next:Quick){pending=next}
export function takeQuick(id:string){
 const next=pending
 pending=undefined
 return next?.id===id?next.values:undefined
}
