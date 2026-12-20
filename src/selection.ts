import {pipeBasisNote} from './steelPipe.ts'
import {limitedRisers,riserRows,temperatureSteps} from './riserLimits.ts'
import tables from './tables.json' with {type:'json'}
import {accessories,additionalClamps,cryoRows,resetFigure} from './accessories.ts'
import {product,type Book} from './catalog.ts'
// PHS complete catalogue (2020), PDF pp. 10 and 22. Working rows only (exclude overtravel).
export const min=[33.7,55.5,86,121,146,184,206,324,402,524,693,890,1226,1615,2248,2836,3953,5113,6770,9029,12026,16247,22639,30285,40069,53257,70580,94396,125765,63200,84179,113729,135834,158473,181709,211994]
export const max=[82.7,117,160,219,293,356,402,570,745,964,1287,1693,2256,3039,4114,5389,7117,9323,12354,16488,21929,29683,41073,54805,73221,96898,128737,173457,228149,115413,153504,207783,246439,287512,328830,383635]
// Both Newton charts label rates in N/mm. The standalone p.7 footer conflicts with p.10.
export const rates=[
[1.4,1.76,2.1,2.8,4.21,4.9,5.62,7.01,9.81,12.6,17,23,29.4,40.7,53.3,73,90.4,120,160,213,283,384,527,701,947,1247,1662,2259,2925,1492,1981,2802,3160,3687,4203,4904],
[.701,.878,1.05,1.4,2.10,2.45,2.81,3.50,4.90,6.29,8.49,11.5,14.7,20.3,26.7,36.5,45.2,60.2,79.8,107,141,192,263,350,474,623,831,1129,1463,745.9,990,1401,1580,1843,2102,2452],
[.350,.439,.526,.700,1.05,1.23,1.41,1.75,2.45,3.15,4.25,5.74,7.35,10.2,13.3,18.2,22.6,30.1,39.9,53.3,70.7,96,132,175,237,312,415,565,731,373,495.2,700.6,790,922,1051,1226],
[.234,.293,.351,.466,.702,.817,.937,1.17,1.63,2.10,2.83,3.83,4.90,6.78,8.89,12.16,15.07,20.05,26.59,35.52,47.16,63.98,87.78,116.8,157.9,207.8,276.9,376.5,487.5],
[.175,.219,.263,.350,.526,.613,.703,.876,1.23,1.57,2.12,2.87,3.68,5.08,6.67,9.12,11.30,15.04,19.94,26.64,35.37,47.99,65.84,87.57,118.4,155.9,207.7,282.4,365.7]]
export const travel=[35,70,140,210,280]
import type {Spring21,Rod21} from './consolidated.ts'
// Replaced on every catalogue revision. Never modify the printed tables.
let checkedH3:Spring21[]=[]
let rods21:Rod21[]=[]
export function setH3(rows:Spring21[],rods:Rod21[]=[]){checkedH3=rows;rods21=rods}
export const reviewedRod=(id:string)=>rods21.find(r=>r.code===id)
export const checkedSpring=(i:number,j:number)=>j===31?checkedH3.find(x=>x.id==='H0'+(i+1)):undefined
// Zero-based indices. The p.10 restriction applies even when the calculated loads fit.
export function springHold(i:number,j:number){
 if(j===31&&!checkedSpring(i,j))return 'H3 rates conflict with the working range on PHS p. 22. Obtain manufacturer confirmation.'
 if(i>=3&&j<15)return 'PHS restricts VS4 and VS5 sizes 1-15 on p. 10. Review a constant support.'
 return ''
}
// Suspension thread X, PHS pp. 11, 13, 15, 17, 19 and 24. Type F has no suspension rod.
const threads=[...Array<number>(15).fill(12),16,16,16,20,24,30,30,36,42,48,56,64,72,80,56,64,72,80,90,90,100]
export function springRow(code:string){
 const m=/^VS([1-5])-(H?)([1-9]\d?)-([A-F])$/.exec(code)
 if(!m||(!m[2]&&+m[3]>29)||(m[2]&&'DE'.includes(m[4])))return
 const i=+m[1]-1,j=+m[3]-1+(m[2]?29:0)
 if(!rates[i][j])return
 const hold=springHold(i,j)
 return {hold,rate:hold?undefined:checkedSpring(i,j)?.rate??rates[i][j],page:j>=29?22:10,thread:m[4]==='F'?undefined:threads[j],
  id:m[2]?'VSH':m[4]==='F'?'VSF':'VS'}
}
export const format=(x:number)=>Number(x.toFixed(3)).toLocaleString('en-US',{maximumFractionDigits:3})
export type Criteria=Record<string,string>
export const defaults:Criteria={...resetFigure('UA1'),cradle:'',unit:'kN',load:'',move:'',direction:'Up',variation:'25',type:'A',layout:'Horizontal',length:'',temp:'',nb:'',clamp:'PA2',other:'0',dust:'No',lift:'No',guide:'No',insulation:'100',density:'240',series:'Automatic',rod:'RA2',strutClamp:'RY3',range:'Automatic'}
export const loadN=(s:Criteria)=>+s.load*({kN:1000,N:1,kgf:9.80665,lbf:4.4482216152605}[s.unit]??NaN)
export type Match={id:string,code:string,book:Book,page:number,details:string[],note:string,review:boolean,box?:number[],thread?:number,fit?:boolean,held?:boolean}
export const rodFor=(n:number)=>tables.rods.find(r=>r[1]*1000>=n)?.[0]
const frames='AAAABBBCCCDDDDDEEEEFFFFGGGGGGHHHII'
const verticalLimit=[60,60,60,60,80,80,80,70,70,70,90,100,100,100,100,100,110,110,110,130,130,140,140,140,150,150,150,180,190,200,240,310,330,350]
const horizontalLimit=[120,160,240,300,340]
const short=[[117,252,292,4.15],[128,263,306,9.7],[177,312,360,20.8],[210,345,402,42.1],[242,377,454,62],[304,439,520,125],[338,473,572,178],[421,556,676,250],[541,676,830,541],[608,743,904,690],[645,780,986,890],[707,842,1076,1335]]
const clevis:Record<number,number>={15:2.45,20:2.45,25:2.45,32:2.45,40:2.45,50:2.45,65:4.9,80:4.9,100:4.9,125:5.88,150:8.34,175:8.34,200:8.34,250:15.2,300:15.2,350:17.2,400:18.1,450:19.6,500:19.6,600:19.6,750:19.6}
export function select(mode:number,s:Criteria):Match[]{
 const n=loadN(s),m=+s.move,k=n/1000,kg=n/9.80665,t=+s.temp,nb=+s.nb
 const valid=(key:string,lower=0)=>!!s[key]?.trim()&&Number.isFinite(+s[key])&&+s[key]>=lower
 const list:Match[]=[]
 function hit(id:string,code:string,page:number,details:string[],note='',review=false){
  if((mode===0||mode===1)&&(s.reserveLoad&&+s.reserveLoad||s.reserveTravel&&+s.reserveTravel))details.push('Spring screen with '+(s.reserveLoad||0)+'% extra operating load and '+(s.reserveTravel||0)+'% extra travel. Verify ancillary loads separately.')
  list.push({id,code,book:mode===0||mode===7?'B':product(id).book,page,details,note,review})
 }
 if(!Number.isFinite(n)||n<=0)return list
 if(mode===10)return accessories(s,n)
 if([0,1,5,8,9].includes(mode)&&!valid('move'))return list
 if([3,4,6].includes(mode)&&(!valid('nb',1)||!Number.isInteger(nb)&&!(mode===6&&nb===12.5)))return list
 const margin=+(s.reserveLoad||0),travelMargin=+(s.reserveTravel||0)
 if((mode===0||mode===1)&&![margin,travelMargin].every(v=>Number.isFinite(v)&&v>=0&&v<=100))return []
 const checkLoad=n*(1+margin/100),checkTravel=m*(1+travelMargin/100)
 if(mode===0){
  if(!valid('variation')||+s.variation>100||!['Up','Down'].includes(s.direction)||!['A','B','C','D','E','F'].includes(s.type))return []
  rates.forEach((row,i)=>{
   if(checkTravel>travel[i]||(s.maxTravel&&(!valid('maxTravel')||checkTravel>+s.maxTravel))||!['Automatic','VS'+(i+1)].includes(s.range))return
   row.forEach((rate,j)=>{
    const high=j>=29
    if(springHold(i,j))return
    const checked=checkedSpring(i,j),lo=checked?.min??min[j],hi=checked?.max??max[j]
    if(checked&&checkTravel>checked.travel)return
    rate=checked?.rate??rate
    if(high&&!['A','B','C','F'].includes(s.type)||s.series==='High load'&&!high||s.series==='Standard'&&high)return
    const change=m*rate, preset=n+(s.direction==='Up'?change:-change), variation=change*100/n
    const swing=rate*checkTravel
    const down=s.direction==='Down'
    if(n-(down?swing:0)<lo||checkLoad+(down?0:swing)>hi||swing*100/n>+s.variation)return
    const key='VS'+(i+1)+'-'+(high?'H'+(j-28):j+1)
    const dims=(tables.dims as Record<string,number[]>)[key]
    const dimPage=high?s.type==='F'?23:24:11+i*2+Number(s.type==='F')
    hit(high?'VSH':s.type==='F'?'VSF':'VS',key+'-'+s.type,high?22:10,[
     format(lo)+' – '+format(hi)+' N working range',
     format(rate)+' N/mm spring rate · '+format(variation)+'% variation',
     format(preset)+' N cold load · '+format(n)+' N hot load',
     'Dimensions on PDF p. '+dimPage+(dims&&'ABC'.includes(s.type)?' · RTO at minimum load '+dims[4+'ABC'.indexOf(s.type)]+' mm':'')+(s.type==='F'?'':' · M'+threads[j]+' connection')],
     high?'Verify multi-coil arrangement and installed dimensions.':'')
   })
  })
  if(!list.length&&s.type!=='F'&&s.range==='Automatic'&&s.series==='Automatic'){
   const alt=select(1,{...s,layout:'Horizontal'}) as Match[]
   return alt.map(a=>({...a,note:'No variable match. Consider horizontal constant suspension. '+a.note,review:true}))
  }
 }
 if(mode===1){
  const extra=Math.max(25,checkTravel/10),req=Math.max(40,Math.ceil((checkTravel+extra)/10)*10)
  const rows=tables.constant as Record<number,number[]>
  const vertical=s.layout==='Vertical'
  for(let j=0;j<34;j++){
   const limit=horizontalLimit[j<10?0:j<15?1:j<19?2:j<23?3:4]
   const allowed=(tr:number)=>vertical?tr>=verticalLimit[j]:j<29&&tr<=limit
   if(!rows[req]||!(rows[req][j]>=checkLoad)||!allowed(req))continue
   let chosen=req
   while(rows[chosen+10]?.[j]>=checkLoad&&allowed(chosen+10))chosen+=10
   hit(vertical?'V1':'H1','C'+frames[j]+'-'+(j+1),j<19?12:13,[
    s.layout+' suspension · '+format(n)+' N operating load',
    format(checkTravel)+' mm '+(travelMargin?'reserved travel':'movement')+' + '+format(extra)+' mm allowance',
    'Required row '+req+' mm · Provided travel '+chosen+' mm',
    'Chart capacity '+format(rows[chosen][j])+' N'],'Confirm the mounting style, spring setting, clearances and travel stops with PHS.',true)
   break
  }
 }
 if(mode===2&&valid('length',1)){
  const len=+s.length,pad=Number(s.installReserve||0),col=Math.ceil((len+pad)/1000)
  if(!Number.isFinite(pad)||pad<0||len-pad<=0)return []
  for(const r of tables.struts){
   const [code,pin,diam,lo,hi]=r,cap=Number(r[4+col])
   if(len-pad<+lo||len+pad>+hi||!(cap>=k))continue
   hit('RS',String(code),7,[cap+' kN at '+col+' m chart length','Pin Ø'+pin+' mm · Body Ø'+diam+' mm',lo+' – '+hi+' mm pin centres'],(len!==1000*col?'Screened at the next longer chart length. ':'')+(+lo>1000?'Using the larger minimum from the combined catalog, p. 65. ':'')+'Verify the end connections and adjustment.')
  }
  short.forEach(([lo,adj,hi,cap],i)=>{
   if(len-pad>=(pad?adj:lo)&&len+pad<=hi&&cap>=k&&len+pad<Number(tables.struts[i]?.[3]??Infinity)-150)
    hit('RSA','RSA-'+(i+1),9,[lo+' – '+hi+' mm pin centres',cap+' kN listed maximum',len<adj?'Reduced adjustment required':'±50 mm adjustment'],'Check the short strut rating, clevis and adjustment with PHS.',true)
  })
 }
 if(mode===3){
  if(s.clamp==='PA10'){
   if(clevis[nb]>=k)hit('PA10','PA10-'+nb,91,['DN '+nb,clevis[nb]+' kN safe working load'],'Confirm service temperature and connection sizes.')
  }else if(valid('temp',0)&&t<=600){
   const steps=temperatureSteps,idx=steps.findIndex(v=>v>=t)
   for(const [code,page,bore,od,grade,rod,...caps] of [...tables.clamps,...additionalClamps,...riserRows]){
    if(!String(code).startsWith(s.clamp+'-')||nb!==bore||t>+grade||!(+caps[idx]>=kg))continue
    const restricted=limitedRisers.find(r=>r.code===code)
    const r=reviewedRod(String(code))
    if(r&&s.rodCentres&&!(+s.rodCentres>=r.low&&+s.rodCentres<=r.high))continue
    hit(s.clamp,String(code),+page,[od+' mm pipe OD · DN '+nb,format(+caps[idx])+' kgf at '+steps[idx]+' °C',r?r.count+' × '+r.thread+' · '+r.grade+' · F '+r.low+'–'+r.high+' mm':'Compatible rods '+rod], restricted?.note??('Next tabulated temperature at or above the input. Confirm material and '+(['PA4','PA6','PA7'].includes(s.clamp)?'riser rod centres.':'connection details.')),!!restricted)
   }
  }
 }
 if(mode===4&&valid('temp',0)){
  for(const [code,page,bore,od,temp,cap] of tables.dynamic)
   if(String(code).startsWith(s.strutClamp+'-')&&bore===nb&&+temp>=t&&+cap>=k)
    hit(s.strutClamp,String(code),+page,[od+' mm OD · DN '+nb,cap+' kN maximum · '+temp+' °C maximum'],'Check the connection pin and load direction against the restraint.')
 }
 if(mode===5&&valid('other')&&valid('temp')&&t===25&&Math.max(m,+s.other)<=37.5){
  const sealed=s.dust==='Yes',id=sealed?'SL07DS':'SL07',x=Math.max(1,Math.ceil(m/12.5)),y=Math.max(1,Math.ceil(+s.other/12.5))
  ;[250,500,1000,2000,4000,8000,16000,32000,64000].forEach((size,i)=>{
   if(kg<size*.4||kg>size)return
   const b=[65,75,85,105,125,165,205,275,375][i]+(sealed?i<6?20:30:0)
   hit(id,id+'-'+size+' · R'+x+' × R'+y,5,[format(size*.4)+' – '+format(size)+' kgf at 25 °C','Movement ±'+x*12.5+' × ±'+y*12.5+' mm','Top plate '+(b+25*(x-1))+' × '+(b+25*(y-1))+' mm'],'Check backing strength and attachment.')
  })
 }
 if(mode===6&&valid('temp',-196)&&t<=100&&[80,100,130,150,180,200,250].includes(+s.insulation)&&[160,240,320].includes(+s.density)){
  const id='CGS-'+'ABCD'[Number(s.lift==='Yes')+2*Number(s.guide==='Yes')]
  if(!['Yes','No'].includes(s.lift)||!['Yes','No'].includes(s.guide))return []
  const bearing=cryoRows(s,n)[0]
  if(bearing)hit(id,id,2,[(nb===12.5?'PHS ½ in · Nom. 12.5 (reference only, enter DN15 for steel pipe review)':'DN '+nb)+' · '+t+' °C · '+s.insulation+' mm insulation',s.density+' kg/m³ HD PUF','Anti-lift '+s.lift+' · Lateral guides '+s.guide,bearing.length+' mm cradle · '+bearing.cap+' kN vertical at 60° bearing arc'],(nb===15?pipeBasisNote(id,nb)+' ':'')+'Vertical bearing screen only. Final shoe selection, creep, shrinkage, steel, uplift and lateral capacity remain on hold.',true)
 }
 if(mode===7&&['RA2','RA3'].includes(s.rod))for(const [r,cap] of tables.rods)if(cap>=k)hit('RA2',s.rod+'M'+String(r).padStart(2,'0'),124,['M'+r+' thread',cap+' kN capacity'],'Verify thread engagement, length and load group.')
 if(mode===8&&m<=70)[834,2550,7850,18240,24220,32750,45310,60510].forEach((cap,i)=>{
  const preload=[137,441,1370,2940,3920,5250,7550,10200][i],r=[9.8,30.4,93.2,219,290,393,540,718][i]
  if(cap>=n&&n>=preload&&preload+r*m<=cap)hit('SWB','SWB'+(i+1),23,[cap+' N maximum · '+preload+' N preload',r+' N/mm · ±70 mm stroke','Reaction at movement '+format(preload+r*m)+' N'],'Capacity screen only. Verify required stiffness and preload by stress analysis.',true)
 })
 if(mode===9)hit('HS','Hydraulic snubber',3,[format(k)+' kN required · '+m+' mm travel'],'Family only. PHS publishes no snubber sizing table at this link. Confirm stroke, lock-up velocity and dynamic capacity.',true)
 return list
}

