// Scheduling for automatic browser saves only. Manual save and Save a copy
// remain independent of the linked-drawing lifecycle.
export const idleMs=1200
export type AutoIssue={revision:number,expires:number,snapshot:string,message:string,attempt:number,conflict:boolean}
type State={
 cad:boolean,draw?:boolean,ready:boolean,dirty:boolean,locked:boolean,historical:boolean,dragging:boolean,
 busy:boolean,revision:number,expires:number,snapshot:string,issue?:AutoIssue
}
export function autoPlan(s:State,now=Date.now()){
 const enabled=(s.cad||!!s.draw)&&s.ready&&!s.locked&&!s.historical&&s.revision>0&&s.expires>now
 const issue=enabled&&s.dirty&&s.issue?.revision===s.revision&&s.issue.expires===s.expires&&
  (s.issue.conflict||s.issue.snapshot===s.snapshot)?s.issue:undefined
 const pause=!enabled||!s.dirty||s.busy||s.dragging||(issue&&issue.attempt===0)
 const delay=pause?null:issue?Math.min(30000,2000*2**Math.min(4,issue.attempt-1)):idleMs
 return {enabled,issue,delay}
}
export function queueSave(delay:number|null,save:()=>void){
 if(delay===null)return
 const timer=setTimeout(save,delay)
 return ()=>clearTimeout(timer)
}
