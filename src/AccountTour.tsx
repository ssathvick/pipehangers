import {lazy,Suspense,useEffect,useState} from 'react'
import {createPortal} from 'react-dom'
import {CirclePlay} from 'lucide-react'
import type {Topic} from './accountLessons'

const Practice=lazy(()=>import('./AccountPractice'))

// An explicit link opens a practice screen, never a live registration or reset action.
export function AccountTour({initial}:{initial?:Topic}){
 const [current,show]=useState<Topic|'menu'|null>(null)
 useEffect(()=>{
  function read(){
   const key=location.hash.match(/^#projects\/guide-(register|verify|reset|backup)$/)?.[1] as Topic|undefined
   show(key??null)
  }
  read()
  window.addEventListener('hashchange',read)
  return ()=>window.removeEventListener('hashchange',read)
 },[])
 function close(){
  show(null)
  if(location.hash.startsWith('#projects/guide-'))location.replace('#projects')
 }
 return <>
  <button type="button" className="accountLaunch" aria-haspopup="dialog" onClick={()=>show(initial??'menu')}><CirclePlay size={17}/>Guided tour</button>
  {current&&createPortal(<Suspense fallback={<div role="status" className="accountLoading">Opening guided tour…</div>}>
   <Practice initial={current} close={close}/>
  </Suspense>,document.body)}
 </>
}
