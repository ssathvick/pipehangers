/** In-memory demo assembly. Only fixed examples, never project or approval records. */
export function catalogueSample<T extends {code:string,vertical:boolean,od:number,nb:number,insulation:number,mount?:unknown}>(row:T){
 const {code,vertical,od,nb,insulation}=row
 const common=()=>({uid:crypto.randomUUID(),x:0,y:0,z:0,angle:0,material:'Simulation only'})
 const label='Demo '+code
 const parts=[
  {...common(),label,id:code,width:350,depth:240,height:800},
  {...common(),label:(vertical?'PHS riser DN':'PHS pipe DN')+nb+' / '+label+' / demo',id:'pipe',width:od,
   height:vertical?1400:od,depth:vertical?od:1400,insulated:insulation>0}
 ]
 return {...row,parts,tag:'C-'+code,revision:1,project:'PHS-TOUR-V1',reference:!!row.mount}
}
