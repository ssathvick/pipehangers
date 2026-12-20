import {categories,names} from './catalog.ts'
import type {Entry} from './listing.ts'
const words=(s:string)=>s.toLowerCase().replace(/[^a-z0-9.]+/g,' ').trim()
const code=(s:string)=>words(s).replaceAll(' ','')
// A match points to a figure, never to an inferred rating for a part number.
export function catalogSearch(entries:Entry[],query:string){
 const text=words(query),key=code(query)
 if(!key)return entries
 const tokens=text.split(' ')
 // A specific figure takes precedence over a possible size suffix on another family.
 // For example, PS4 does not mean size 4 of PS, and PCS F is not every saddle with an F in its text.
 const specific=entries.some(p=>code(p.id)===key||code(p.code)===key||p.attributes.some(a=>code(a.label)===key))
 const whole=(s:string)=>(' '+s+' ').includes(' '+text+' ')||(' '+s+' ').includes(' '+key+' ')
 function rank(p:Entry){
  const figures=[p.id,p.code,...p.code.split(/\s+(?:\/|–|·)\s+/)].map(code)
  if(p.id.toLowerCase()===text||code(p.code)===key||code(p.id)===key)return 0
  if(figures.includes(key))return 1
  const attributes=p.attributes.flatMap(a=>[a.label,a.value])
  if(attributes.some(a=>code(a)===key))return 2
  const title=words([p.name,p.code,p.id,p.spec].join(' '))
  const bag=words([title,categories[p.cat],p.description,...attributes,p.hasReference?names[p.book]:''].join(' '))
  if(specific){
   if(whole(title))return 3
   return whole(bag)?4:7
  }
  if(title.includes(text))return 3
  if(tokens.every(t=>bag.includes(t))||bag.split(' ').some((_,i,a)=>a.slice(i,i+3).join('').startsWith(key)))return 4
  const first=tokens[0]
  if(/^vs[1-5]$/.test(first)&&p.mode===0||/^c[a-i]$/.test(first)&&p.mode===1)return 5
  // Read a numeric or thread suffix only after a full, known figure prefix.
  const prefixes=[...figures,...p.attributes.map(a=>code(a.label))]
  if(prefixes.some(f=>f.length>=2&&key.startsWith(f)&&/^(?:m\d+|\d+)$/.test(key.slice(f.length))&&(!/\d$/.test(f)||text.startsWith(f+' ')||key.startsWith(f+'m'))))return 5
  if(/\d/.test(first)&&figures.includes(first))return 6
  return 7
 }
 return entries.map(p=>({p,r:rank(p)})).filter(row=>row.r<7).sort((a,b)=>a.r-b.r).map(row=>row.p)
}
