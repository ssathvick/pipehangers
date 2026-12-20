import {Help} from './Guide'
import {useState} from 'react'
import {FlaskConical,Copy,Plus,LogOut,ArrowUpRight} from 'lucide-react'
import {demoHref,demoId} from './demo'
import type {Account} from './Account'
import './demo.css'

export default function DemoBar({page,account}:{page:string,account:Account}){
 const [copy,set]=useState('Copy demo link')
 const tabs=[['supportiq','SupportIQ'],['catalog','Catalogue'],['manage/engineering','Engineering'],['plugins','Plugins'],['draw','PHS Draw'],['cad','PHS CAD'],['projects','Demo projects'],['draw/assembly','Assembly tour']]
 const url=location.origin+demoHref(demoId).replace('#manage/engineering',['supportiq','catalog','plugins','draw','cad','projects'].includes(page)?'#'+page:'#manage/engineering')
 const active=page==='assembly'?'draw/assembly':['supportiq','catalog','draw','cad','projects','plugins'].includes(page)?page:'manage/engineering'
 return <div className="demoTop">
 <div className="wrap demoRibbon">
 <div className="demoLabel"><FlaskConical size={20}/><b>Demo mode</b><span>{demoId==='workbook'?'Sample':demoId.slice(0,8)}</span></div>
 <span>Simulated data only. Approvals and projects stay here.</span>
 {page==='supportiq'&&(account.user?<button onClick={account.leave}>Sign out</button>:<a href="#supportiq/cloud">Cloud sign in</a>)}<Help topic={page==='supportiq'?'supportiq':'demo'} compact label={page==='supportiq'?'SupportIQ help':'Demo help'}/><a href={account.user?.role?"/#manage/engineering":"/#catalog"}>Exit demo <ArrowUpRight size={15}/></a>
 </div>
 {account.user?.role&&<div className="wrap demoTools">
 <div className="demoLinks" role="navigation" aria-label="Demo workspace">{tabs.map(([slug,label])=><a key={slug} aria-current={active===slug?'page':undefined} href={'#'+slug}>{label}</a>)}</div>
 <div>
 <button onClick={async()=>{try{await navigator.clipboard.writeText(url);set('Link copied');setTimeout(()=>set('Copy demo link'),2200)}catch{window.prompt('Copy the link for the manager',url)}}}><Copy size={15}/>{copy}</button>
 <button onClick={()=>{location.assign(demoHref(crypto.randomUUID()))}}><Plus size={16}/>New demo</button>
 {page!=='supportiq'&&<button onClick={account.leave}><LogOut size={15}/>Sign out</button>}
 </div></div>}
 </div>
}
