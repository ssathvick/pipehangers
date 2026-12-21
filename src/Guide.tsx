import {ArrowUpRight, CircleHelp} from 'lucide-react'
import './guide.css'

export const manual=(import.meta.env.VITE_DOCS_URL||'https://docs.pipehangers.co.in/').replace(/\/*$/,'/')

// Only fixed public topics go into the URL. Never forward a project, demo or account identifier.
const guides={
 account:'Sign in and recover access',registration:'Create a PHS account',verification:'Verify your email',
 'password-reset':'Reset your password',projects:'Save and reopen a project',versions:'Versions and backups',
 draw:'PHS Draw',cad:'PHS CAD parts',library:'Insert components',views:'Drawing views',sheet:'Drawing and A4 preview',
 location:'Grid and survey location',bom:'Bill of materials',review:'BIM and BOM review',exports:'Export files',
 checks:'Engineering checks',sets:'Drawing sets',exchange:'Plant exchange',settings:'Project settings',
 autocad:'Insert a 1:1 drawing',link:'AutoCAD desktop sync',plant:'Plant connectors',workspace:'Catalogue roles and workflow',
 add:'Add a product',edit:'Edit a product or part number',visibility:'Hide, archive or republish',
 approve:'Manager approval',return:'Return and resubmit',register:'Engineering clarifications',
 excel:'21 engineering records',families:'22 product families',mounts:'17 mounting arrangements',geometry:'222 pipe combinations',
 supportiq:'SupportIQ field guide',demo:'Demo workspace',plugins:'Simulated plug-ins',sync:'Demo assembly and synchronisation',
 select:'Product selector',types:'Support types',catalog:'Digital catalogue',model:'3D product study',help:'Troubleshooting'
}
export type GuideTopic=keyof typeof guides
export function Documentation({onClick}:{onClick?:()=>void}){
 return <a className="phsDocs" href={manual} target="_blank" rel="noopener noreferrer" onClick={onClick}
  title="PHS documentation (opens in a new tab)">Documentation<ArrowUpRight size={14} aria-hidden="true"/></a>
}
export function Help({topic,section,label='Help',compact=false}:{topic:GuideTopic,section?:number,label?:string,compact?:boolean}){
 const title=label+' · '+guides[topic]+' (opens in a new tab)'
 return <a className={'phsHelp'+(compact?' phsInline':'')} target="_blank" rel="noopener noreferrer"
   href={manual+'#'+topic+(section===undefined?'':'/s'+section)} title={title} aria-label={title}>
  <CircleHelp size={17} aria-hidden="true"/>{label}</a>
}
