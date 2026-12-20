import {openSheets} from './readReturn.ts'
import {families,familySchema,keys,type Return22,type Schedule} from './familyRules.ts'
import compare from './psComparison.json' with {type:'json'}

// Rebuild by protected identifiers, not the visible sort order or cached Excel results.
export async function readFamilyReturn(file:File,room:string){
 const {sheets,at,digest}=await openSheets(file)
 if([...sheets.keys()].sort().join('|')!==['PS sizes','Questions','Register','START.HERE','Size data'].join('|'))throw Error('Use the five tabs of the PHS 22-family return.')
 const required:Record<string,[number,string,string]>={
 Register:[30,'L','Family'],Questions:[426,'I','Field ID'],'Size data':[308,'I','Field ID'],'PS sizes':[229,'I','PS1 to PS4 group']}
 for(const [name,[last,col,label]] of Object.entries(required)){
  at(name,'B8',label)
  for(const [key,c] of sheets.get(name)!)if(/^[A-Z]+\d+$/.test(key)&&Number(key.replace(/\D/g,''))>last&&key[0]<=col&&(c.value||c.formula))throw Error(name+' '+key+' is outside the template.')
 }
 at('Register','G8','PHS scope');at('Questions','G8','Reply type');at('Size data','E8','Part or order code');at('PS sizes','F8','Governing basis')
 function read(s:string,columns:string,n:number){return [...columns].map(c=>at(s,c+n))}
 function index(s:string,end:number){
  const m=new Map<string,number>()
  for(let i=9;i<=end;i++){
   const id=at(s,'B'+i)
   if(!id||m.has(id))throw Error(s+' B'+i+' — missing or duplicate ID.')
   m.set(id,i)
  }
  return (key:string)=>{const n=m.get(key);if(!n)throw Error('Missing '+s+' row for '+key+'.');return n}
 }
 const reg=index('Register',30),question=index('Questions',426),comp=index('PS sizes',229)
 const editions=compare.map(([key,a,b])=>{
  const n=comp(key)
  at('PS sizes','C'+n,key.split('-')[1]);at('PS sizes','D'+n,a);at('PS sizes','E'+n,b)
  return [key,...read('PS sizes','FGHI',n)]
 })
 const values:string[][]=[],all=new Set(families.flatMap(f=>f.fields.map(q=>q.id)))
 for(let n=9;n<=308;n++){
  const row=read('Size data','BEFGI',n)
  if(!row.some(Boolean))continue
  if(!all.has(row[0]))throw Error('Size data B'+n+' — unknown field ID.')
  values.push(row)
 }
 return families.map(f=>{
  const n=reg(f.code),sign=read('Register','GHIJKL',n)
  at('Register','C'+n,f.name)
  if(/^\d{1,5}(?:\.\d+)?$/.test(sign[3]))sign[3]=new Date((Math.floor(+sign[3])-25569)*86400000).toISOString().slice(0,10)
  if(/^\d{4}-\d\d-\d\dT00:00:00(?:\.0+)?Z?$/.test(sign[3]))sign[3]=sign[3].slice(0,10)
  const answers=f.fields.map(q=>{
   const i=question(q.id)
   at('Questions','C'+i,f.code);at('Questions','D'+i,q.field);at('Questions','E'+i,q.question);at('Questions','F'+i,q.unit)
   return [q.id,...read('Questions','GHI',i)]
  })
  const records=values.filter(a=>f.fields.some(q=>q.id===a[0]))
  const schedule:Schedule[]=[]
  for(const [id,item,condition,v,ref] of records)if(id===f.fields[0].id&&condition.startsWith('PHS22:')){
   const fields=v.split('|').map(x=>x.trim())
   if(fields.length!==keys.length-3)throw Error(f.code+' — use 13 values separated by | for the PHS22 selection row.')
   schedule.push(Object.fromEntries(keys.map((k,i)=>[k,[item,condition.slice(6).trim(),...fields,ref][i]])) as Schedule)
  }
  const data=familySchema.safeParse({family:f.code,room,file:file.name,digest,sign,answers,values:records,schedule,editions:answers.some(a=>a[1]==='PS sizes')?editions:[]})
  if(!data.success)throw Error(f.code+' — shorten the file name or a response above 1,600 characters.')
  return data.data as Return22
 })
}
