import {products} from './catalog.ts'

// These are display assets only. Their presence never grants a CAD part, rating or public listing.
const extras:Record<string,string>={
 VSG:'Variable spring trapeze',
 VU1:'Inverted constant hanger · single point',
 VU2:'Inverted constant hanger · two points',
 VUB:'Inverted constant support · base mounted',
 COUNTERWEIGHT:'Lever with counterweight',
 PS4:'Two-way guide base',
 RA17A:'Bent eye rod · left hand',
 RA18A:'Welded eye rod · left hand',
 HVA:'Adhesive anchor',
 'HSL-TZ':'Sleeve anchor',
 HUC:'Undercut anchor',
 'STRUT-DOUBLE':'Double strut clamp',
 'SLIDE-BRONZE':'Bronze slide bearing',
 'SLIDE-GRAPHITE':'Graphite slide bearing',
 'RA8-PIPE':'Tubular turnbuckle',
 'RA8-PROFILE':'Profiled turnbuckle',
 TB8:'Batten plate',
 PA18:'Welded overstrap · 1A',
 'PA16-STRAP':'Welded overstrap · 5'
}
export const extraModels=Object.entries(extras).map(([id,name])=>({id,name,img:'/diagrams/fig-'+id+'.webp'}))
export const illustrations=[...products.map(({id,name,img})=>({id,name,img})),...extraModels]
export function illustration(id:string){return illustrations.find(p=>p.id===id)!}
