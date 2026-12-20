import docs from './documents.json' with { type: 'json' }
export const files={V:'variable-effort-supports',C:'constant',D:'dynamic-restraints',A:'pipeclamps-ancillaries-load-group',L:'low-friction-barings',K:'phspl-cryogenic',B:'complete',R:'rigidstruts'}
export const names={V:'Variable Effort Supports',C:'Constant Effort Supports',D:'Dynamic Restraints',A:'Pipe Clamps & Ancillaries',L:'Low Friction Bearings',K:'Cryogenic Supports',B:'Complete PHS Catalog',R:'Rigid Struts'}
export type Book=keyof typeof files
export const books=Object.keys(files) as Book[]
export const pdf=(b:Book,page=1)=>'/catalogues/'+files[b]+'.pdf#page='+page
export const documents=docs.map(d=>{
 const b=books.find(k=>files[k]+'.pdf'===d.file)
 const title=b?names[b]:decodeURIComponent(d.url.split('/').pop()!).slice(0,-4).replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim()
 const group=b?'Catalogs':d.pages.includes('site-erection-storage.php')?'Manuals':d.pages.includes('newsletter.php')?'Newsletters':d.pages.includes('press-release.php')?'Press':'Certificates & policies'
 return {...d,title,group}
})
export const categories=['Variable Hangers','Constant Hangers','Rigid Struts','Pipe Clamps','Ancillaries','Hydraulic Snubbers','Slide Bearings','Cryogenic Supports']
export const modes=['Spring hanger','Constant support','Rigid restraint','Pipe clamp','Strut clamp','Slide bearing','Cryogenic shoe','Hanger rod','Sway brace','Hydraulic snubber','Catalog component']
export type Product={id:string,name:string,cat:number,code:string,book:Book,start:number,end:number,img:string,description:string,spec:string,mode:number}
export const products:Product[]=[]
function add(id:string,name:string,cat:number,code:string,book:Book,start:number,end:number,img:string,description:string,spec:string,mode=-1){
 products.push({id,name,cat,code,book,start,end,img:img?'/models/'+img+'.webp':'/diagrams/'+id+'.png',description,spec,mode})
}
add('VS','Variable Spring Hanger',0,'VS1 – VS5','V',3,18,'variable','Suspended variable effort supports for pipework with vertical thermal movement. Select the range, spring size and attachment from the hot and preset loads.','Travel up to 280 mm',0)
add('H1','Constant Spring Hanger',1,'H1 / H2','C',3,33,'constant','A horizontal spring unit with a bell crank mechanism that maintains supporting effort through vertical travel. Check the suspension style and clearances.','Horizontal suspension',1)
add('RS','Rigid Strut',2,'RS','R',3,7,'rigid','Adjustable axial restraint for transient loading in tension and compression. Capacity depends on installed pin-to-pin length.','11 sizes · Up to 890 kN',2)
add('PA2','Two-Bolt Pipe Clamp',3,'PA2','A',14,20,'clamp','Carbon steel pipe clamp for unlagged pipe. Verify outside diameter and compatible rod size.','Rated at 350 °C',3)
add('HS','Hydraulic Snubber',5,'Hydraulic','D',3,5,'hydraulic','Allows slow thermal movement and restrains impulsive motion. The linked dynamic restraint book supplies clamp information. Obtain the snubber rating and stroke from PHS.','Dynamic restraint',9)
add('CGS-A','Cryogenic Pipe Shoe',7,'CGS-A','K',1,6,'cryo','HD PUF insulated shoe for axial and vertical loads without lateral guides or anti-lift restraints.','−196 to +100 °C',6)
add('VSF','Variable Spring Support',0,'Type F','V',3,18,'base','Base-mounted variable effort spring support with load applied above the spring. Verify installed height and sliding surface.','Base mounted',0)
add('SL07','PTFE Slide Bearing',6,'SL07','L',3,5,'bearing','Bonded PTFE slides against polished stainless steel. Select a range for each movement axis.','±12.5 to ±37.5 mm',5)
add('SWB','Spring Sway Brace',0,'SWB1 – SWB8','V',22,23,'','Preloaded spring restraint for controlling pipe vibration. Confirm the effect of the preload and spring rate by analysis.','±70 mm travel',8)
add('VSH','High Load Spring Support',0,'H1 – H7','V',19,21,'','Multi-coil variable supports for high loads. The high-load chart covers three spring ranges.','VS1 – VS3',0)
add('V1','Vertical Constant Hanger',1,'V1 / V2','C',3,33,'','Vertical spring housing for suspended constant effort support. Refer to the black limit line on the selection chart.','Vertical suspension',1)
add('HFMT','Base-Mounted Constant Support',1,'HFMT / HFMH / VFMT / VFM','C',3,35,'','Foot-mounted constant effort styles with the attachment above or below the base. Check model-specific dimensions.','Base mounted')
add('RSA','Short Rigid Strut',2,'RSA','R',8,9,'','For pin centres below the normal rigid strut minimum. Available adjustment varies with length.','12 sizes',2)
add('RWC','Welding Clevis',2,'RWC','R',6,7,'','Structural clevis for connecting the pin end of a rigid strut. Match the pin diameter and load.','RWC-1 to RWC-11')
for(const key of ['RY3','RY4','RP5'])add(key,'Strut Clamp · '+key,2,key,'D',10,61,'','Pipe attachment for dynamic restraints. Select by pipe bore, temperature and load. Check the pin size against the restraint.','Dynamic restraint',4)
add('SL07DS','Sealed Slide Bearing',6,'SL07DS','L',3,5,'bearing','Slide bearing with an integral dust seal for contaminated environments. Verify backing structure strength.','PTFE with dust seal',5)
for(const [k,label] of [['B','Anti-Lift'],['C','Guided'],['D','Guided Anti-Lift']])add('CGS-'+k,label+' Cryogenic Shoe',7,'CGS-'+k,'K',1,6,'cryo',label+' HD PUF pipe shoe for cold service. PHS must check shrinkage, clamp forces and design stresses.','−196 to +100 °C',6)
add('TR','Cryogenic Trunnion Support',7,'HD PUF','K',1,6,'cryo','Thermally isolated trunnion for cold service. Request a project-specific design from PHS.','Cold service')
function ancillary(id:string,title:string,page:number,code=id,end=page,clamp=false,mode=-1,book:Book='A'){
 const spec=clamp?'Pipe attachment':id.startsWith('RA')?'Rod hardware':id.startsWith('UA')?'Structural attachment':id.startsWith('PR')?'Rolling support':'Support hardware'
 add(id,title,clamp?3:4,code,book,page,end,'',title+' · '+code+'. Check the dimensioned drawing, material notes and ordering table for the required size and connection.',spec,mode)
}
ancillary('PA3','Three-Bolt Pipe Clamp',21,'PA3',42,true,3)
ancillary('PA4','Four-Bolt Riser Clamp',43,'PA4',45,true,3)
ancillary('PA6','Six-Bolt Riser Clamp',46,'PA6',60,true,3)
ancillary('PA7','Flat Plate Riser Clamp',61,'PA7',76,true,3)
ancillary('PS','Pipe Clamp Base',77,'PS1 / PS2 / PS3',83,true)
ancillary('PA8','Grip & Non-Grip U-Bolts',90,'PA8 / PA9',90,true)
ancillary('PA10','Clevis Hanger',91,'PA10',91,true,3)
ancillary('PA20','Offset Pipe Clamp',95,'PA20',95,true)
ancillary('PA22','Hold-Down & Anchor Clamps',96,'PA22 / PA23',96,true)
ancillary('PCL','Light Duty Clamp Base',97,'PCL',97,true)
ancillary('UA1','Lug Attachment',8)
ancillary('UA2','Beam Welding Attachment',8)
ancillary('UA3','Rocking Washer Attachment',8)
ancillary('UA4','Inverted Beam Attachment',9)
ancillary('UA5','Ceiling Plate',9)
ancillary('UA6','Beam Clamp',88)
ancillary('RA1','Eye Rod',9)
ancillary('RA2','Hanger & All-Thread Rods',10,'RA2 / RA3',10,false,7)
ancillary('RA4','Locknut, Nut & Flat Washer',10,'RA4 / RA5 / RA6')
ancillary('RA7','Rod Couplings',125,'RA7 / RA7A / RA7B',125,false,-1,'B')
ancillary('RA8','Turnbuckles',126,'RA8 / RA8A – RA8E',126,false,-1,'B')
ancillary('RA9','Spherical Washer & Cup',127,'RA9 / RA10',127,false,-1,'B')
ancillary('RA11','Dual-Faced Rocking Washer',12,'RA11 / RA12')
ancillary('RA13','Rod Clevis',128,'RA13 / RA13A / RA13B',129,false,-1,'B')
ancillary('RA14','Clevis Pin',13)
ancillary('RA15','Weldless Eye Nut & Spade End',130,'RA15 / RA15A',130,false,-1,'B')
ancillary('RA16','Forged Eyebolt',88,'RA16 / RA16A')
ancillary('RA17','Eye Rods',88,'RA17 / RA18')
ancillary('RA19','Double Bent Eye Rod',88)
ancillary('TB6','I-Beam Spreader',84)
ancillary('TB7','Twin Channel Spreader',85,'TB7 / TB8',86)
ancillary('ANCHOR','Expansion & Adhesive Anchors',89,'HSA / KA / HSL / HVU')
for(const n of [11,13,15,17])ancillary('PA'+n,'Welded Overstraps · '+(n==11?'2A & 2B':n==13?'3A & 3B':n==15?'4 & 5':'6, 1A & 1B'),91+(n-11)/2,'PA'+n+' – PA'+(n==17?19:n+1))
ancillary('PA21','Adjustable Pedestal',95)
ancillary('PBL','Light & Heavy Duty Bases',97,'PBL / PBH')
ancillary('PTB','Tubular & Sectional Bases',98,'PTB / PTE / PSB')
ancillary('LUG','Pipe Lug Attachment',99,'PA16')
ancillary('PCS','Insulation Protection Saddles',100,'PCS',101)
;['Short Pattern Pipe Roller','Adjustable Roller Stand','Pipe Roller & Stand','Pipe Roller','Adjustable Roller Chair','Support Roller Chair'].forEach((x,i)=>ancillary('PR'+(i+1),x,102+Math.floor(i/2)))
ancillary('PAL','Pipe Alignment Guide',105,'PAL A / B')
// Approved options have separate engineering identities. Do not reseed the public catalogue.
import publishedOptions from './catalogOptions.json' with {type:'json'}
export const engineeringOptions=publishedOptions.map(p=>({...p,book:p.book as Book,description:'',spec:''}))
export function product(id:string){return (products.find(p=>p.id===id)??engineeringOptions.find(p=>p.id===id))!}
