import {useRef,useState} from 'react'
import {Mail,MessageCircle,X,ExternalLink} from 'lucide-react'
import './iqDelivery.css'

type Channel='email'|'whatsapp'
const statuses={simulated:'Simulated',pending:'Pending',accepted:'Provider accepted',rejected:'Rejected',unconfigured:'Setup needed',unknown:'Unconfirmed'}
type State=keyof typeof statuses
export type Delivery={subject:string,text:string,chat:string,link:string,target:'Engineering'|'Director'|'Sales Manager',email:State,whatsapp:State}
const display={email:'Email',whatsapp:'WhatsApp'}
const explanation={
 simulated:'Demo preview only. No external message was sent.',
 pending:'Submission in progress. Refresh the workspace for the latest status.',
 accepted:'The provider accepted this message. Delivery to a device or inbox has not been confirmed.',
 rejected:'The provider rejected this message. Check sender, template and recipient settings.',
 unconfigured:'Sending is blocked. Ask the site administrator to check provider settings and recipient consent.',
 unknown:'The provider response is unconfirmed. Check provider records before attempting another send.'
}
type Row={version:number,updated:string,delivery?:Delivery}
export function MessagePreview({item}:{item:Row}){
 const box=useRef<HTMLDialogElement>(null)
 const [channel,select]=useState<Channel>('email')
 const m=item.delivery
 if(!m)return null
 const choose=(c:Channel)=>{select(c);if(!box.current?.open)box.current?.showModal()}
 const buttons=(tabs=false)=><div className="iqChannelButtons">{(['email','whatsapp'] as const).map(c=>{
  const Icon=c==='email'?Mail:MessageCircle
  return <button key={c} onClick={()=>choose(c)} className={'iqChannel '+c} aria-label={display[c]+' preview v'+item.version} aria-pressed={tabs?channel===c:undefined}>
   <Icon size={15}/><span>{display[c]}</span><small>{statuses[m[c]]}</small>
  </button>
 })}</div>
 return <div className="iqReceipts">
  {buttons()}
  <dialog className="iqPreview" ref={box} aria-label="Notification preview">
   <div className="iqBar"><h2>Message preview</h2><button className="iqBtn" onClick={()=>box.current?.close()} aria-label="Close preview"><X/></button></div>
   <p>For {m.target} · v{item.version} · {new Date(item.updated).toLocaleString('en-IN')}</p>
   {buttons(true)}
   <div className="iqSendNote">{explanation[m[channel]]}</div>
   {channel==='email'?<div className="iqMailCard"><b>{m.subject}</b><p>{m.text}</p></div>:
    <div className="iqChatCard"><div><b><MessageCircle size={16}/>SupportIQ</b><p>{m.chat}</p></div></div>}
   <a href={m.link} target="_blank" rel="noopener noreferrer" className="iqBtn iqGo">Open secure review <ExternalLink size={15}/></a>
  </dialog>
 </div>
}
export function DeliveryLog({history}:{history:Row[]}){
 const rows=history.filter(r=>r.delivery)
 return <div className="iqDeliveryLog">
  <h3>Email and WhatsApp</h3>
  <p>{rows.length?'Review the messages generated for this workspace. Each recipient needs a SupportIQ sign-in to see the enquiry.':'New review requests, approvals and returns will appear here. Demo messages stay in SupportIQ unless a provider is enabled for this workspace.'}</p>
  {rows.map(r=><div className="iqDeliveryRow" key={r.version}>
   <div><strong>v{r.version} · {r.delivery!.target}</strong><p>{r.delivery!.subject.replace('[PHS SupportIQ demo] ','')}</p></div>
   <MessagePreview item={r}/>
  </div>)}
 </div>
}
