import type {Approval} from './approvedPipe.ts'
export type Demand22={family:string,service:string,axis:string,orientation:string,dn:string,od:string,lag:string,load:string,temp:string}
export function select22(rows:Approval[],d:Demand22){
 if(![d.dn,d.od,d.lag,d.temp,d.load].every(x=>typeof x==='string'&&/^-?\d+(?:\.\d{1,6})?$/.test(x))||+d.load<=0)return
 return rows.filter(a=>a.kind==='family'&&a.family===d.family&&a.service===d.service&&a.axis===d.axis&&
  d.orientation===(a.dims[6]?'Vertical':'Horizontal')&&a.nb===+d.dn&&a.od===+d.od&&a.dims[5]===+d.lag&&
  +d.temp>=a.low&&+d.temp<=a.high&&+d.load>=a.minLoad!&&+d.load<=a.limit)
 .sort((x,y)=>x.limit-y.limit||x.code.localeCompare(y.code,'en',{numeric:true}))[0]
}
