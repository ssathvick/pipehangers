import {z} from 'zod'
import {cases,planFor} from '../src/iqTourPlan.ts'

const input=z.object({
 job:z.enum(['22925','23495','23924']),mode:z.enum(['mine','team']),
 id:z.string().min(1).max(48),status:z.enum(['active','paused','finished']),
 completed:z.array(z.string().min(1).max(48)).max(64).optional(),
 base:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1)
}).strict()
const fields='job,mode,id,status,revision,updated,completed'
function decode(row){
 return {...row,legacy:row.completed==null,completed:row.completed?JSON.parse(row.completed):row.status==='finished'?['quiz']:[]}
}
const own='room=? AND recipient=? AND permission=?'
const table='phs_iq_demo_tours'
export async function tourRows(db,room,scope,role){
 const rows=(await db.prepare(`SELECT ${fields} FROM ${table} WHERE ${own} ORDER BY updated DESC`).bind(room,scope,role).all()).results
 // Cleared slots retain a revision only. They are never presented as paused tours.
 return {tours:rows.filter(r=>r.id).map(decode),tourBases:rows.filter(r=>!r.id).map(({job,mode,revision})=>({job,mode,revision}))}
}
// Only return the configured account for each room role. No account identifiers leave the worker.
export async function trainingRows(db,room,roster){
 const results=await db.prepare(`SELECT recipient,permission,${fields} FROM ${table} WHERE room=?`).bind(room).all()
 const versions=Object.fromEntries([...roster.keys()].map(role=>[role,0]))
 const marks=[]
 for(const {recipient,permission,...row} of results.results){
  if(roster.get(permission)!==recipient)continue
  versions[permission]=Math.max(versions[permission],row.updated)
  if(row.id)marks.push({role:permission,...decode(row)})
 }
 return {marks,versions}
}
const resetInput=z.object({
 target:z.string().min(1).max(32),
 versions:z.record(z.string(),z.number().int().nonnegative())
}).strict()
// A single write clears six positions per selected login. The clock advances even
// for a previously unused slot, so a stale device cannot recreate a cleared tour.
export async function resetTraining(req,readBody,db,room,roster,reply){
 let input
 try{input=resetInput.parse(await readBody(req,2048))}catch{return reply(400,{error:'Check the training reset selection.'})}
 const {target,versions}=input
 const roles=target==='all'?[...roster.keys()]:[target]
 if(roles.length!==Object.keys(versions).length||roles.some(r=>!roster.has(r)||!Object.hasOwn(versions,r)))
  return reply(400,{error:'Choose an available user or the full team.'})
 const accounts=roles.map(role=>({role,scope:roster.get(role),base:versions[role]}))
 const jobs=Object.keys(cases)
 // Freeze the selection and compare all clocks before changing any of them.
 const changed=await db.prepare(`
  WITH accounts AS MATERIALIZED (
   SELECT json_extract(value,'$.role') AS role,json_extract(value,'$.scope') AS scope,json_extract(value,'$.base') AS base
   FROM json_each(?)
  ), ready AS MATERIALIZED (
   SELECT * FROM accounts WHERE NOT EXISTS (
    SELECT 1 FROM accounts a WHERE a.base<>COALESCE((
     SELECT MAX(updated) FROM ${table} WHERE room=? AND recipient=a.scope AND permission=a.role
    ),0)
   )
  )
  INSERT INTO ${table} (room,recipient,permission,job,mode,id,status,revision,updated,completed)
  SELECT ?,a.scope,a.role,j.value,m.value,'','paused',1,MAX(?,a.base+1),'[]'
  FROM ready a CROSS JOIN json_each(?) j CROSS JOIN json_each('["mine","team"]') m WHERE true
  ON CONFLICT(room,recipient,permission,job,mode) DO UPDATE SET
   id='',status='paused',revision=revision+1,updated=excluded.updated,completed='[]'
  RETURNING revision`).bind(JSON.stringify(accounts),room,room,Date.now(),JSON.stringify(jobs)).all()
 if(!changed.results.length)return reply(409,{error:'Training changed during confirmation. Refresh the report and review the selection again.'})
 return null
}
// Called only after the SupportIQ account, room, origin and editor checks.
export async function saveTour(req,readBody,db,room,scope,role,reply){
 const fail=(status,error)=>reply(status,{error})
 let mark
 try{mark=input.parse(await readBody(req,4096))}catch{return fail(400,'Check the tour bookmark.')}
 const {job,mode,id,status,base}=mark
 // Delegation can change during a rehearsal. A bookmark never grants action permissions.
 const allowed=new Set(['Director','Sales Manager'].flatMap(route=>planFor(job,role,mode,route).map(step=>step.id)))
 if(!allowed.has(id)||mark.completed?.some(step=>!allowed.has(step))||status==='finished'&&id!=='quiz')return fail(400,'Unknown step for this account and enquiry.')
 const found=await db.prepare(`SELECT 1 AS ok FROM json_each(
   (SELECT body FROM phs_iq_demo_revisions WHERE room=? ORDER BY version DESC LIMIT 1),'$.store.jobs')
   WHERE json_extract(value,'$.number')=? LIMIT 1`).bind(room,job).first()
 if(!found)return fail(404,'Save this enquiry in the selected demo workspace first.')
 const user=[room,scope,role],key=[...user,job,mode]
 const prior=await db.prepare(`SELECT ${fields} FROM ${table} WHERE ${own} AND job=? AND mode=?`).bind(...key).first()
 // Check conflicts before validating quiz credit. A stale tab may still carry
 // the previous round's quiz after a different device has already restarted.
 if((prior?.revision??0)!==base){
  if(prior?.revision===base+1&&prior.id===id&&prior.status===status){
   const saved=decode(prior)
   if((mark.completed||[]).every(step=>saved.completed.includes(step)))return reply(200,{mark:saved})
  }
  return fail(409,'This tour changed or was reset. Load the cloud position to continue.')
 }
 const steps=new Set(prior?decode(prior).completed:[])
 if(mark.completed?.includes('quiz')&&status!=='finished'&&!steps.has('quiz'))return fail(400,'Finish the quiz before recording it.')
 for(const step of mark.completed||[])steps.add(step)
 if(status==='finished')steps.add('quiz')
 const completed=JSON.stringify([...steps])
 const clock=`MAX(?,COALESCE((SELECT MAX(updated)+1 FROM ${table} WHERE ${own}),0))`
 const time=[Date.now(),...user]
 // Compare and write in one statement. Changes to a different case or tour do not conflict.
 const row=base===0
  ?await db.prepare(`INSERT INTO ${table} (room,recipient,permission,${fields})
    VALUES (?,?,?,?,?,?,?,1,${clock},?) ON CONFLICT DO NOTHING RETURNING ${fields}`).bind(...key,id,status,...time,completed).first()
  :await db.prepare(`UPDATE ${table} SET id=?,status=?,revision=revision+1,updated=${clock},completed=?
    WHERE ${own} AND job=? AND mode=? AND revision=? RETURNING ${fields}`).bind(id,status,...time,completed,...key,base).first()
 if(row)return reply(200,{mark:decode(row)})
 const current=await db.prepare(`SELECT ${fields} FROM ${table} WHERE ${own} AND job=? AND mode=?`).bind(...key).first()
 if(current?.id===id&&current.status===status&&current.revision===base+1&&[...steps].every(step=>decode(current).completed.includes(step)))return reply(200,{mark:decode(current)})
 return fail(409,'This tour changed on another device. Load the cloud position to continue.')
}
