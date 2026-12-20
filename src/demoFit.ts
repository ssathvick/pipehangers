// Browser-only training inputs. No live sizing or approval fields are produced.
export type Fit={od:number,insulation:number,load:number}
export const limits={od:[20,1220],insulation:[0,200],load:[0,250]} as const
// Presets match the DN and OD pairs in geometry/clamps.csv.
export const diameters=[
 [15,21.3],[20,26.7],[25,33.4],[32,42.2],[40,48.3],[50,60.3],[65,73],[80,88.9],[90,101.6],[100,114.3],
 [125,141.3],[150,168.3],[175,193.7],[200,219.1],[225,244.5],[250,273],[300,323.9],[350,355.6],
 [400,406.4],[450,457.2],[500,508],[550,558.8],[600,609.6],[650,660.4],[700,711.2],[750,762],
 [800,812.8],[850,863.6],[900,914.4],[950,965.2],[1000,1016]
] as const
export const boreFor=(od:number)=>diameters.find(pair=>pair[1]===od)?.[0]??0
export const bareSeat=(id:string)=>['TR','PTB','LUG'].includes(id)
export const validFitValue=(key:keyof Fit,n:number)=>Number.isFinite(n)&&n>=limits[key][0]&&n<=limits[key][1]&&Math.abs(n*100-Math.round(n*100))<1e-7
type Sample={title?:string,project?:string,code:string,vertical?:boolean,parts?:object[],od?:number,insulation?:number}
export function resizeExample<T extends Sample>(row:T,fit:Fit){
 const {od,insulation,load}=fit
 if(row.project!=='PHS-TOUR-V1'||row.parts?.length!==2||!row.od||!Object.keys(limits).every(key=>validFitValue(key as keyof Fit,fit[key as keyof Fit])))
  throw Error('Check the demo dimensions and load.')
 const {code,vertical}=row,nb=boreFor(od),cut=bareSeat(code)
 const jacket=od+2*insulation,seat=Math.round((cut?od:jacket)*100)/100
 const radial=seat/(row.od+(cut?0:2*(row.insulation??0)))
 // A deliberately illustrative width change, with 5 kN as the neutral point.
 // Independent C# checks recompute all dimensions before any host sees the part.
 const axial=Math.pow(radial,.85)*Math.pow((load+2)/7,.18)*(cut?1+.5*insulation/jacket:1)
 const run=Math.max(1400*axial,10*jacket,1400*Math.pow(radial,.7))
 const parts=[
  {...row.parts[0],width:350*radial,depth:240*(vertical?radial:axial),height:800*(vertical?axial:radial)},
  {...row.parts[1],width:od,depth:vertical?od:run,height:vertical?run:od,insulated:insulation>0,
   label:(vertical?'PHS riser DN':'PHS pipe DN')+(nb||' (custom OD)')+' / Demo '+code+' / demo'}
 ]
 const title=code.startsWith('PCS-')?row.title?.replace(/ · (\d+ mm)$/, ' · $1 sample'):row.title
 return {...row,title,project:'PHS-FIT-V1',parts,nb,od,insulation,load,seat}
}
export function axialWidth(bodies:{vertices:Float32Array}[],vertical:boolean){
 let min=Infinity,max=-Infinity
 for(const {vertices} of bodies)for(let i=vertical?2:1;i<vertices.length;i+=3){
  min=Math.min(min,vertices[i]);max=Math.max(max,vertices[i])
 }
 return Math.round((max-min)*100)/100
}
