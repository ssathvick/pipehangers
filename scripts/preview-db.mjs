import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
export function openDatabase(path=':memory:'){
 const sql=new DatabaseSync(path)
 const dir=new URL('../drizzle/',import.meta.url)
 const version=sql.prepare('PRAGMA user_version').get().user_version
 const files=readdirSync(dir).filter(name=>name.endsWith('.sql')).sort()
 files.slice(version).forEach((name,i)=>{
   sql.exec('BEGIN')
   sql.exec(readFileSync(new URL(name,dir),'utf8'))
   sql.exec('PRAGMA user_version='+(version+i+1))
   sql.exec('COMMIT')
 })
 return {prepare(statement){
   const st=sql.prepare(statement)
   return {bind(...args){return {first:()=>st.get(...args),all:()=>({results:st.all(...args)})}}}
 },close:()=>sql.close()}
}
