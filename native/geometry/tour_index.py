"""Compose the fixed, simulation-only catalogue index from the geometry inventory."""
import csv,json
from pathlib import Path
home=Path(__file__).resolve().parent
lib=json.loads((home/'library.json').read_text())
extra=json.loads((home/'tour-parts.json').read_text())
groups={
"Spring supports":"VS H1 VSF VSH V1 HFMT VU1 VSG VU2 VUB",
"Restraints":"RS HS SWB RSA RWC RY3 RY4 RP5 STRUT-RISER STRUT-SS STRUT-INCLINED STRUT-DOUBLE COUNTERWEIGHT",
"Clamps and guides":"PA2 PA3 PA4 PA6 PA7 PA8 PA10 PA20 PA22 PA11 PA13 PA15 PA17 PA18 PA16-STRAP PAL LUG",
"Shoes and bases":"CGS-A CGS-B CGS-C CGS-D TR PS PCL PA21 PBL PTB PS4",
"Structural attachments":"UA1 UA2 UA3 UA4 UA5 UA6 TB6 TB7 TB8 ANCHOR HST HVA HUC HSL-TZ",
"Rod hardware":"RA1 RA2 RA4 RA7 RA8 RA9 RA11 RA13 RA14 RA15 RA16 RA17 RA19 RA18A RA17A RA8-PROFILE RA8-PIPE",
"Rollers and slides":"PR1 PR2 PR3 PR4 PR5 PR6 SL07 SL07DS SLIDE-BRONZE SLIDE-GRAPHITE",
"Protection saddles":"PCS PCS-A PCS-B PCS-C PCS-D PCS-E PCS-F"}
special={'HS':[445],'COUNTERWEIGHT':[20,20],'PTB':[310,250,15,88,7],'TR':[88,8,150],'STRUT-DOUBLE':[20,12,13],'STRUT-INCLINED':[20,20,20,12,13],'STRUT-RISER':[12,13],'STRUT-SS':[12,13]}
names={r['Family']:r['Description'] for r in csv.DictReader((home/'coverage.csv').open(encoding='utf-8-sig'))}
index=[]
for category,ids in groups.items():
 for k in ids.split():
  lag={'PCS':25,'PCS-A':25,'PCS-B':40,'PCS-C':50,'PCS-D':65,'PCS-E':80,'PCS-F':100,'TR':45}.get(k,65 if k.startswith('CGS') else 0)
  nb,od={'PA6':(150,168.3),'PA7':(250,273)}.get(k,(100,114.3))
  contact='Pipe attachment'
  if category in ['Spring supports','Rod hardware','Structural attachments'] or k in ('RS','RSA','RWC','SWB','COUNTERWEIGHT'):
   contact='Via clamp'
  if k.startswith('SL') or k in ('VSF','VSH','HFMT','VSG','VUB','PA21','PBL','TB6','TB7','TB8','ANCHOR','HST','HVA','HUC','HSL-TZ'): contact='Via saddle'
  if k.startswith('PR'):contact='Roller seat'
  if lag:contact='Insulated seat' if k!='TR' else 'Branch pad'
  if k in ['PA4','PA6','PA7','STRUT-RISER']:contact='Riser clamp'
  if k.startswith('STRUT') or k=='RSA':contact='Via clamp'
  src=extra[k]['file'] if k in extra else lib.get(k,{}).get('source','')
  if k in ('PA2','PA3','PA4','PA6','PA7','PA8','PA10','PA20','PA22','PCL','RY3','RY4','RP5'):src='PHS contact drawing'
  if k.startswith('STRUT'):src='rigid_strut.blend'
  if k=='COUNTERWEIGHT':src='PHS weight stack'
  if k in ('PTB','TR') or (src.startswith('PHS Three') and k.startswith(('PR','PCS','CGS','PA','PS'))):src='Simulated geometry'
  if src.startswith('PHS Three'):src='PHS catalogue model'
  row=dict(code=k,title=names[k],category=category,contact=contact,source=src,nb=nb,od=od,vertical=k in ('PA4','PA6','PA7','STRUT-RISER'),insulation=lag)
  if k in special:row['mount']=special[k]
  index.append(row)
assert len(index)==len(names)==len(set(x['code'] for x in index))==99
(home/'tour.json').write_text('[\n'+',\n'.join('  '+json.dumps(x,ensure_ascii=False) for x in index)+'\n]\n',encoding='utf-8',newline='\n')
