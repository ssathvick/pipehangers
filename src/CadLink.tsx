import {Help} from './Guide'
import {useState,useRef,useEffect} from 'react'
import {Cable,X} from 'lucide-react'
import type {RecordInfo} from './Projects'

type Session={expires:number,last_seen:number}
type Props={live?:RecordInfo,blocked:boolean,api:(url:string,method?:string,data?:unknown)=>Promise<any>,update:(item:any)=>void,onLink:(id:string,expires:number)=>void}
export function CadLink(props:Props){
 const {live,blocked}=props,id=live?.id
 const box=useRef<HTMLDialogElement>(null)
 const last=useRef(props)
 last.current=props
 const [session,link]=useState<Session|null>(null),[code,enter]=useState(''),[note,say]=useState(''),[working,set]=useState(false)
 const epoch=useRef(0)
 const base='/'+id+'/link'
 function connection(info:Session|null){
  link(info)
  if(id)last.current.onLink(id,info?.last_seen&&Date.now()-info.last_seen<32000?info.expires:0)
 }
 async function check(){
  if(!id||working)return
  const stamp=++epoch.current
  try{
   const r=await last.current.api(base)
   if(epoch.current!==stamp||id!==last.current.live?.id)return
   connection(r.session||null)
   if(r.revision>last.current.live!.revision){
    if(last.current.blocked){say('A newer cloud version exists. Save your edits as a copy or reopen the project.');return}
    const item=await last.current.api('/'+id)
    if(epoch.current!==stamp||id!==last.current.live?.id||last.current.blocked||item.archived||item.revision<=last.current.live.revision)return
    last.current.update(item)
   }
   say('')
  }catch(e){if(epoch.current===stamp)say((e as Error).message)}
 }
 useEffect(()=>{enter('');connection(null);say('');void check();return()=>{epoch.current++}},[id])
 useEffect(()=>{
  if(!id)return
  const poll=()=>{if(!document.hidden||(session&&!session.last_seen))void check()}
  const timer=setInterval(poll,session?3500:22000)
  document.addEventListener('visibilitychange',poll)
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',poll)}
 },[id,!!session,!!session?.last_seen,working])
 async function submit(stop=false){
  if(!live||working)return
  const stamp=++epoch.current
  set(true);say('')
  try{
   const r=await props.api(base,'POST',stop?{stop}:{revision:live.revision,device:code.replace(/[ -]/g,'').toUpperCase()})
   if(stamp===epoch.current){connection(r.session);enter('');say(stop?'Disconnected.':'Waiting for the desktop…')}
  }catch(e){say((e as Error).message)}finally{set(false)}
 }
 const status=session?(Date.now()-session.last_seen<32000?'Desktop live':session.last_seen?'Desktop paused':'Awaiting desktop'):'PHS Link'
 return <><button className={'outline cadLink'+(session?' paired':'')} onClick={()=>{box.current?.showModal();void check()}}><Cable size={16}/>{status}</button>
 <dialog ref={box} className="projectDialog linkDialog">
 <div className="sectionhead"><div className="guideHeading"><h2>PHS Link · Desktop sync</h2><Help topic="link" section={session?2:undefined}/></div><button className="icon" aria-label="Close desktop link" onClick={()=>box.current?.close()}><X/></button></div>
 <p>{live?live.title+' · '+live.tag+' · v'+live.revision:'Sign in and save or open a cloud project to connect.'}</p>
 {session?<section><strong>{status}</strong>
 <p>Linked until {new Date(session.expires).toLocaleTimeString()}. PHS Draw and CAD save after you pause editing while a desktop link is active. Keep the connected model open. Verify revision and object identity before continuing.</p>
 <button className="outline" disabled={working} onClick={()=>submit(true)}>Disconnect desktop</button></section>:<>
 <details><summary>AutoCAD 2026 · PHS Link 1.2</summary>
 <ol><li><a href="/PHSLink-2026.zip" download>Download the PHS Link installer (1.2.0) for AutoCAD 2026</a> for 64-bit Windows. Save your work and close AutoCAD before upgrading. Extract the ZIP and run the MSI with administrator approval. This release is unsigned.</li>
 <li>In AutoCAD, save a blank millimetre drawing as a DWG. On the <strong>PHS Link</strong> ribbon choose <strong>Connect</strong>.</li>
 <li>Enter the code from your own AutoCAD session. Choose <strong>Start sync</strong> in AutoCAD and confirm the tag.</li></ol>
 <p className="help">Use PHSABOUT to verify loading, or PHSCONNECT and PHSSTART at the command line.</p></details>
 <details><summary>Plant 3D, AVEVA E3D and Smart 3D · 0.11.0 pilot</summary><Help topic="plant" compact label="Plant connector help"/>
 <p><a href="/PHS-Geometry.html" target="_blank" rel="noopener">Explore all 99 product families in 3D ↗</a> · Inspect the pipe interface, catalogue page and connection status.</p>
 <p><a href="/PHS-Plant-Link.zip" download>Download PHS Plant Link for Windows</a>. The unsigned pilot contains the Plant 3D 2026 bundle and build kits for AVEVA E3D and Smart 3D. Your CAD administrator must build the vendor entry points using the installed SDKs. Test in a disposable model first.</p>
 <ol><li>Run <strong>PHSPLANT</strong> in Plant 3D or open PHS Plant Link in your host. Use <strong>New code</strong> and enter it below.</li><li>Choose <strong>Fetch project</strong>, verify the project tag and map the selected object to its PHS component.</li><li>Start sync. Only mapped objects exchange positions and part details. Save changes in the native host. Size changes, missing objects or conflicts require review.</li></ol>
 <p><strong>Manage a new assembly</strong></p>
 <p>For a disposable model, select <strong>Manage assembly</strong> before generating a code. Pair the code shown, fetch the project and confirm the origin. Start managed sync to create and resize supported components. You can copy, resize or remove them from the desktop panel. Automatic removal and native project saving are separate options. Saving can include unrelated work.</p>
 <p>Newly approved engineering sizes require Plant Link 0.11.0. Update the plugin before pairing. Use <strong>Add pipe reference</strong> on an eligible part. Enter project dimensions for risers. Confirm the PA7 lug arrangement or standard PA20 and PCL mounting when prompted. In Plant Link, enable <strong>Connect verified pipe attachments</strong> for a straight pipe aligned with the drawing depth axis or a verified vertical riser. For approved PCS saddles and CGS shoes, match installed insulation exactly. Rollers require a travel and clearance check. Matching requires one compatible pipe in each model. Use <strong>Export 3D</strong> for a detailed OBJ. Unmatched families keep their envelopes. Plant 3D uses the native support API. E3D and Smart 3D need approved site adapters for native geometry and connections. Tested in simulation only. Check all dimensions before issue.</p></details>
 <form onSubmit={e=>{e.preventDefault();void submit()}}>
 <label className="field">Desktop device code<input autoComplete="off" placeholder="6 groups of 4 characters" maxLength={32} value={code} onChange={e=>enter(e.target.value)}/></label>
 <p>Pair only a code from your own computer. Grants this desktop access for four hours, including component changes and removals in managed mode. Changes save private revisions automatically and desktop edits clear prior engineering approvals. Disconnect here or in the host.</p>
 {live&&blocked&&<p>Save pending changes before linking.</p>}
 <button className="primary" disabled={working||!live||blocked||!/^[a-f0-9]{24}$/i.test(code.replace(/[ -]/g,''))}>Link this project</button></form></>}
 {note&&<p className="warn" role="status">{note}</p>}
 <details><summary>AutoCAD DWG save behaviour</summary><p className="help">PHS Link 1.2.0 saves the entire local DWG, including other edits, after each synced model change. Check the DWG save status with PHSSTATUS before disconnecting. Older plug-ins require manual DWG saves.</p>
 <p className="help">Move, copy, rotate, scale or erase linked blocks. Edit part numbers and grades with PHSSET. Loose lines, exploded geometry and unlinked objects do not become BOM entries. Keep at least one component.</p></details>
 </dialog></>
}
