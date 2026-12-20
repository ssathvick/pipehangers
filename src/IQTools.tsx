import {useState,type ReactNode} from 'react'
import {Download,Upload} from 'lucide-react'
import {saveIQ} from './iqFiles'
import {reviewBook,type Grid} from './iqValidation'
import type {Team} from './IQWorkspace'
import type {Workspace,Job,Quote} from './supportIQ'
import type {DeskCommand} from './iqDeskSchema'

export type Props={
 store:Workspace,j:Job,q:Quote,team?:Team,dirty:boolean,
 update:(patch:Partial<Job>)=>void,create:(j:Job)=>void,choose:(s:string)=>void,
 commit:(w:Workspace)=>void
}
export type Panel=Props&{
 send:(input:DeskCommand)=>Promise<void>,allowed:boolean,edit:boolean,
 run:(f:()=>Promise<void>|void)=>void,report:(s:string)=>void,busy:boolean
}
export const message=(e:unknown)=>e instanceof Error?e.message.slice(0,300):'Check the selected file.'
export function FileButton({label,accept,read,disabled=false}:{label:string,accept:string,read:(f:File)=>void,disabled?:boolean}){
 return <label className="iqBtn"><Upload/>{label}<input type="file" aria-label={label} hidden accept={accept} disabled={disabled} onChange={e=>{const f=e.target.files?.[0];if(f)read(f);e.target.value=''}}/></label>
}
export function Rows({rows,limit=12}:{rows:Grid,limit?:number}){
 const [page,set]=useState(0),pages=Math.max(1,Math.ceil((rows.length-1)/limit)),index=Math.min(page,pages-1)
 return <><div className="iqScroll iqResult"><table><thead><tr>{rows[0].map((v,i)=><th key={i}>{v}</th>)}</tr></thead>
 <tbody>{rows.slice(index*limit+1,index*limit+1+limit).map((r,i)=><tr key={i}>{r.map((v,k)=><td key={k}>{v}</td>)}</tr>)}</tbody></table></div>
 {pages>1&&<div className="iqTools"><button className="iqBtn" disabled={!index} onClick={()=>set(index-1)}>Previous</button>
 <span>{rows.length-1} rows · {index+1} / {pages}</span><button className="iqBtn" disabled={index+1===pages} onClick={()=>set(index+1)}>Next</button></div>}</>
}
export function Export({run,title,pages,label='Download Excel'}:{run:Panel['run'],title:string,pages:Record<string,Grid>,label?:string}){
 return <button className="iqBtn" onClick={()=>run(async()=>saveIQ('DEMO-'+title+'.xlsx',await reviewBook('DEMO ONLY / NO RELEASE / '+title,pages)))}><Download/>{label}</button>
}
export function Nav({list,value,set}:{list:string[],value:string,set:(s:string)=>void}){
 return <div className="iqDeskNav">{list.map(s=><button key={s} type="button" aria-pressed={value===s} onClick={()=>set(s)}>{s}</button>)}</div>
}
export function Hint({children}:{children:ReactNode}){return <p className="iqHint">{children}</p>}
