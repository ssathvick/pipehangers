import fields from './familyFields.json' with {type:'json'}
import type {Row} from './PluginDemo'
import {bareSeat} from './demoFit.ts'

const bolts='phs_clamps_horizontal.blend'
const hardware='RA4_5_6_lock_full_washer.blend'
const support='ua5_ceiling_plate.blend'
const lugs='ua1_lug.blend'
const strut='rigid_strut.blend'
type Model={part:string,assets:string[],mount:string,under?:boolean}
const clamp=(part:string):Model=>({part,assets:[bolts],mount:'Clamped base'})
const authored=(code:string,shape:string,mount:string,under=false,nuts=false):Model=>({
 part:'New Blender demo · '+shape,
 assets:['Demo-'+code+'.blend',...(nuts?[hardware]:[])],mount,under
})
const anchor=(code:string,shape:string)=>authored(code,shape,'Base plate',true,true)
const brace:Model={part:'Blender strut barrel, eyes, adjuster and fittings with a reconstructed clamp',assets:[strut,lugs,support,bolts],mount:'Pinned restraint'}
const models:Record<string,Model>={
 VSG:{part:'Blender Type G spring pair on a reconstructed trapeze',assets:['variable_VS1_19b-typeG.blend'],mount:'Beam and saddle',under:true},
 HS:{part:'PHS hydraulic snubber with Blender lugs, ceiling plate and fasteners',assets:['HS.glb',lugs,support,bolts],mount:'Pinned restraint'},
 'STRUT-RISER':brace,'STRUT-INCLINED':brace,'STRUT-SS':brace,'STRUT-DOUBLE':brace,
 COUNTERWEIGHT:authored('COUNTERWEIGHT','Pivoted beam and weight stack','Lever and clamp',false,true),
 PS:clamp('Reconstructed pipe shoe with Blender clamp bolts'),
 PS4:authored('PS4','Two-way guide with four shoes','Clamped base'),
 PAL:authored('PAL','Split housing and alignment ribs','Clamped base'),
 PA22:authored('PA22','Bent strap with liner and feet','Strap and feet',false,true),
 PTB:authored('PTB','Vented tubular base and gussets','Pipe seat',true),
 TR:authored('TR','Trunnion with insulating collar','Insulation cutaway',true),
 TB8:authored('TB8','Batten plates on a twin beam','Beam and saddle',true,true),
 RA4:{part:'Blender rod hardware on a simulated hanger and clamp',assets:[hardware,bolts],mount:'Rod and clamp'},
 ANCHOR:anchor('ANCHOR','Expansion and bonded fixings'),
 HVA:anchor('HVA','Adhesive anchor cutaway'),
 HUC:anchor('HUC','Undercut anchor segments'),
 HST:anchor('HST','Stud and expansion clips'),
 'HSL-TZ':anchor('HSL-TZ','Sleeve, spacer and wedge'),
 'SLIDE-BRONZE':authored('SLIDE-BRONZE','Bronze pad and mating plates','Pipe seat',true),
 'SLIDE-GRAPHITE':authored('SLIDE-GRAPHITE','Graphite pad and mating plates','Pipe seat',true)
}
export const familyNames=new Map(fields.map(f=>[f.code,f.name]))
const ps1:Model={part:'Adapted Blender saddle and folded base with simulated upper straps and Blender bolts',assets:['pipe_base_holder.blend',bolts],mount:'Clamped base'}
export const familyModel=(row:Row)=>{
 if(row.tag!=='F22-'+row.code)return
 if(row.code==='PS'&&row.size?.startsWith('PS1-'))return ps1
 return models[row.code]
}
export function approvedModel(row:Row):Row{
 const model=familyModel(row)
 if(!model||!row.size||!row.od||!row.parts||row.parts.length!==2||row.project!=='PHS-DEMO-V1')
  throw Error('Reload the selected case to verify its demo model.')
 return {...row,title:familyNames.get(row.code),contact:model.mount,reference:true,source:model.assets.join(', '),
  seat:row.od+(bareSeat(row.code)?0:2*(row.insulation??0))}
}
