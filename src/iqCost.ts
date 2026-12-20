// Local-only regression model. No price tables, customer records or release credentials ship with the application.
export type Input=Record<string,any>
export type Trace=Record<string,number>
export const rates=['Spring unit','Stool','Slide pad','Base hardware','Lug','Top attachment','Clamp','Fork','Bottom attachment','Eye nut','Rod','Turnbuckle','Extras','Finish','Couplers']
export function reproduce(T:Input,x:Input,rigid:boolean,barStock=false){
 const warnings:string[]=[]
 const t:Trace={}
 function at(sheet:string,key:string|number,column:number,exact=false){
  const rows=(T[sheet] as any[][]).filter(r=>r[0]!=null&&r[0]!=='')
  const norm=(k:any)=>typeof k==='string'?k.toLowerCase():k
  const k=norm(key)
  let r=rows.find(row=>norm(row[0])===k)
  if(!exact){
   let start=0,end=rows.length
   while(start<end){
    const mid=Math.floor((start+end)/2),v=norm(rows[mid][0])
    if(typeof v===typeof k?v<=k:typeof v==='number')start=mid+1
    else end=mid
   }
   r=rows[start-1]
   if(r&&norm(r[0])!==k)warnings.push(sheet+' used a different lookup band for '+key)
  }
  if(!r)throw Error('Missing '+sheet+' reference')
  return Number(r[column-1]??0)
 }
 if(!rigid){
  const s=T.assySettings
  const range=T.clhRange.find((r:any[])=>r[0]===x.size.slice(0,2)&&r[2]>=x.travel)
  if(!range)throw Error('Missing constant travel band')
  const key=x.size+x.att+range[1]
  if(!Object.hasOwn(T.vlhcost,key))throw Error('Unknown constant model')
  ;[t.M,t.DL,t.DK,t.DN,t.DM]=T.vlhcost[key]
  t.AB=x.length-x.cut-x.rto
  t.AE=/^(bm1|hbmcs|vbmcs)$/i.test(x.att)&&t.AB>150?t.AB:0
  t.AJ=x.padCost;t.BS=s.C3===true?at('lugTop',x.rod,3):0
  t.CK=x.extraCost;t.CJ=x.extraWt
  t.DO=at('paintAssyCW19',s.AD7,3,true)
  const surface=at('paintAssyCW4',s.AD8,3,true),prep=s.DC10+s.DC11
  t.DP=1.4*(t.DN*prep+t.DO*t.DK+(s.AD7===8?t.DN*s.DC12:0))
  t.DQ=t.DM*prep+t.DL*surface
  t.DR=t.CJ;t.DS=0;t.DT=t.DR*prep;t.DU=0
  const paint=t.DT+t.DQ+t.DP
  t.DV=paint===0?0:Math.max(25,paint)
  t.CE=t.M+t.CK+t.AJ+t.DV+t.BS
  t.CF=t.CE*x.qty;t.CG=t.CF*(x.factor??1)
 }else{
  if(x.top!==3||x.bottom!==10)throw Error('Rigid attachment pair outside reference scope')
  const s=T.rigSettings,d=x.rod,turn=String(x.tb).toUpperCase()==='T'
  t.E=Number(String(d).slice(-2));t.I=Math.abs(x.length-x.cut)
  t.J=at('miscLoad',d,2,true);t.K=at('miscLoad',d,3,true)
  if(!(x.hot>t.J&&x.hot<t.K))warnings.push('Rigid rod outside reference load band')
  const cols=(table:string,list:number[])=>list.map(n=>at(table,d,n))
  ;[t.O,t.P,t.Q,t.R]=cols('t125',[23,22,25,26])
  ;[t.T,t.U,t.V]=turn?cols('tT',[2,4,3]):[0,0,0]
  ;[t.AN,t.AO,t.AP,t.AQ]=cols('t122b',[13,12,15,16])
  t.AR=t.AN+t.U+t.P;t.AS=t.I-t.AR
  const stock=(column:number)=>at('misc',t.E,column),dia=stock(5),ends=turn?4:2
  const base=!barStock&&x.rodWtFormula==='nominal'?t.E:dia
  const length=Math.max(450,t.AS),mass=(v:number)=>length*v*v*7.85*3.142/4000000
  t.AT=!t.I&&base===dia?0:mass(base)
  t.AU=turn?t.AS/2:t.AS;t.AV=t.AS-t.AU
  t.AX=t.I?length*dia*3.142/1e6:0
  t.CF=t.I?length*stock(3)+ends*stock(4):0
  t.AY=s.A14===true&&t.E<64?t.CF:t.I?mass(dia)*stock(6)*1.1+ends*(stock(2)+stock(4)):0
  t.BE=at('rodCoupler',d,4)*(Number(t.AU>s.F11)+Number(t.AV>s.F11))
  t.BN=x.temp>400?0:x.clampWt;t.BO=x.temp>400?x.clampWt:0
  t.BP=t.AT+t.AP+t.V+t.Q;t.BQ=t.AX+t.AQ+t.R
  t.BR=s.BZ2*(t.BP+t.BN+t.BO)
  const coating=at('paintRigBU',s.AS9,3)
  t.BS=s.AS9===6?coating*t.BP:coating*t.BQ+t.BP*s.BZ3
  t.BT=(t.BN+t.BO)*s.BZ3
  t.BU=x.hot===0?0:Math.max(20,t.BS+t.BR+t.BT)
  t.BH=t.BE+t.AY+t.AO+t.T+t.O+x.clampCost+t.BU;t.BI=t.BH*x.qty
 }
 if(Object.values(t).some(x=>!Number.isFinite(x)))throw Error('Invalid reference calculation')
 return {trace:t,warnings:[...new Set(warnings)]}
}
export function costParts(T:Input,x:Input,rigid:boolean,stock:boolean){
 const {trace:t,warnings}=reproduce(T,x,rigid,stock)
 const amounts=rigid?[0,0,0,0,0,t.O,x.clampCost,0,t.AO,0,t.AY,t.T,0,t.BU,t.BE]:[t.M,0,t.AJ,t.BS,0,0,0,0,0,0,0,0,t.CK,t.DV,0]
 return {amounts,warnings,unit:rigid?t.BH:t.CE}
}
