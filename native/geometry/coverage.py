"""Join the PHS publication index and independently reconciled pipe schedules."""
from pathlib import Path
import csv,json,collections
here=Path(__file__).resolve().parent
def rows(path):
 with (here/path).open() as handle:return list(csv.DictReader(handle))
families=json.loads((here/'families.json').read_text('utf8'))
holds=json.loads((here/'contacts.json').read_text('utf8'))['held']
samples=['PA2-100-2','PA3-100-2-400','PA4-100-0-400','PA6-150-0-400','PA8-100','PA10-100','PA22-100','RY3-100-1-400','RY4-100-1-400','RP5-100-1-400','PA7-250-0-400','PA20-100','PCL-100']
catalog={r['code']:dict(family=r['code'].split('-')[0],page=int(r['clamp_pdf_page']),DN=r['nb'],OD=r['outside_diameter'],span=r['width_E']) for r in rows('clamps.csv')}
catalog.update({r['code']:r for r in rows('contacts.csv')})
counts=collections.Counter(r['family'] for r in catalog.values())
assert len(catalog)==4941 and len(families)==99
notes={
 'PA7':'Use a listed opening and project E and F. Confirm load-bearing lugs separately. No weld or load approval.',
 'PS':'Base dimensions differ between editions. Confirm the governing revision and load direction.',
 'PS4':'Base dimensions differ between editions. Confirm the two-way guide arrangement and approved drawing.',
 'PA20':'Horizontal pipe with standard upright offset base. Confirm the PA2 clip and mounting before linking.',
 'PCL':'Two upright PA2 clips on a PBL base. Confirm clip spacing. The optional 45° layout is excluded.',
 'PBL':'Confirm the light or heavy base, pipe seat and weld detail. The preview shows the light base.',
 'PA21':'Select the head arrangement and the mating clamp or roller. The pedestal alone has no pipe joint.',
 'PAL':'Confirm the guide gap, insulation and permitted axial movement.',
 'LUG':'Confirm elbow radius, lug position, load direction and weld.',
 'VSG':'Type G rod subassembly only. Confirm the two spring reactions, beam and connecting parts.',
 'PA8':'Grip type only. PA9 is a loose fit. Confirm the plate and hardware before installation.',
 'PA22':'PA22 and PA23 are fit checks only. Confirm clearances, anchor loads and fixings.',
 'PA10':'Confirm hanger thread and load. Pipe OD uses an unambiguous PHS cross-reference.',
 'PA4':'Confirm the strap width E and rod centres F against project dimensions.',
 'PA6':'Confirm the strap width E and rod centres F against project dimensions.'
}
def note(k,v):
 if k in notes:return notes[k]
 if v['hold']:return v['hold']
 if k in counts:return 'Check the load direction, reaction and pin or rod interface for this assembly.'
 if k.startswith('CGS') or k.startswith('PCS'):return 'Confirm insulation thickness, contact radius, load path, shoe length and clearances.'
 if k.startswith('PR'):return 'Confirm roller profile, support elevation and running clearance. Preserve pipe movement.'
 if k in ['PA11','PA13','PA15','PA16-STRAP','PA17','PA18']:return 'Confirm restraint direction, clearance, weld and supporting steel. Do not infer fixed contact.'
 if k.startswith(('UA','RA','TB')) or k in ['RWC','RS','RSA','SWB']:return 'Connect through the specified rod, pin, structural member or pipe attachment.'
 if k.startswith('SL'):return 'The sliding interface requires a mating support and movement allowance.'
 return 'Confirm the hanger arrangement and use a separately selected pipe attachment.'
with (here/'coverage.csv').open('w',encoding='utf-8',newline='') as out:
 w=csv.writer(out,lineterminator='\n')
 w.writerow(['Family','Description','Reference geometry','Pipe association','Codes checked for attachment','Sizing','Conditions or required confirmation','Held attachment rows','Catalogue'])
 for k,v in families.items():
  n=counts[k]
  axis='Vertical' if k in ['PA4','PA6','PA7'] else 'Horizontal' if n else 'Indirect' if k.startswith(('UA','RA','TB','SL')) or k in ['RWC','RS','RSA','SWB','VS','H1','V1','VSH'] else 'Hold'
  sample=next((s for s in samples if s.startswith(k+'-')),None)
  v.update(checked=n,axis=axis,note=note(k,v))
  if sample:v.update(sample=sample,dimensions=catalog[sample])
  w.writerow([k,v['name'],v['source'] if not n else 'Parametric contact model / '+v['source'],axis,n,'Review required' if v['hold'] else 'Existing catalogue rules',v['note'],' | '.join(c+': '+x for c,x in holds.items() if c.startswith(k+'-')),'https://pipehangers.co.in/catalogues/'+v['book']+'.pdf#page='+str(v['page'])])
(here/'preview.json').write_text(json.dumps(dict(samples=samples,products=families),ensure_ascii=False,indent=1)+'\n',encoding='utf8')
print('Coverage',collections.Counter(v['axis'] for v in families.values()),counts)
