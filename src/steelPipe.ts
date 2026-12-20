/** Restricted steel-pipe cross references. Never substitute an OD from a nominal number. */
export const pipeBasis={
 half:{dn:15,od:21.3,nps:'½',url:'https://assets.victaulic.com/assets/uploads/literature/G-109.pdf#page=65'},
 large42:{dn:1050,od:1066.8,nps:'42',url:'https://assets.victaulic.com/assets/uploads/literature/16.16.pdf#page=4'},
 large48:{dn:1200,od:1219.2,nps:'48',url:'https://assets.victaulic.com/assets/uploads/literature/16.16.pdf#page=4'}
} as const
export function steelPipe(family:string,dn:number){
 if(/^CGS-[A-D]$/.test(family)&&dn===15)return pipeBasis.half
 if(family==='PR1'||family==='PR3')return dn===1050?pipeBasis.large42:dn===1200?pipeBasis.large48:undefined
}
export const cryoKey=(dn:number)=>dn===15?12.5:dn
export function pipeBasisNote(family:string,dn:number){
 const m=steelPipe(family,dn)
 if(!m)return ''
 return (m.dn===15?'PHS ½ in · Nom. 12.5 is the bearing table row. ':'')+
  'Only for NPS '+m.nps+' steel, DN '+m.dn+', OD '+m.od+' mm. Confirm the project line specification and controlled mounting drawing.'
}
