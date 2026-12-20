"""Cross-check pipe interface rows against both PHS publications and the local selection index."""
from pathlib import Path
from collections import Counter,defaultdict
import json,csv,hashlib,re,sys
import pymupdf
here=Path(__file__).resolve().parent
root=here.parents[1]
source=root/'src'
books=root/'public/catalogues'
clamp=books/'pipeclamps-ancillaries-load-group.pdf'
dynamic=books/'dynamic-restraints.pdf'
full=books/'complete.pdf'
def read(p):return json.loads(p.read_text('utf8'))
tables=read(source/'tables.json')
sizes=read(source/'sizing.json')
parts={x['code']:x for x in sizes['rows']}
odmap=defaultdict(set)
for code,n,b,o,*_ in tables['clamps']+tables['dynamic']:
 if code!='PA6-150-4-600':odmap[b].add(o)
def scan(pdf,sections):
 out={}
 with pymupdf.open(pdf) as doc:
  for lo,hi,offset in sections:
   for page in range(lo,hi+1):
    words=doc[page+offset-1].get_text('words')
    for x,y,_,_,code,*_ in words:
     if not re.fullmatch(r'(?:RY[34]|RP5|PA(?:4|6|8|10|22|23))-\d+(?:-\d+-\d+)?',code):continue
     family=code.split('-')[0]
     if family in ['RY3','RY4','RP5']:cols=[67,197,224,248,300]+([] if family=='RP5' else [325,349])
     elif family in ['PA4','PA6']:cols=[53,96,116,135,174,194,213,232]
     elif family=='PA8':cols=[35,70,88,108,127,148]
     elif family=='PA10':cols=[36,71,90,110,132,155,221,246]
     else:cols=[35,54,79,98,117,138,158,179,199,209]
     row=[(u-x,t) for u,v,_,_,t,*_ in words if abs(v-y)<2]
     def item(c):
      vals=[t for k,t in row if abs(k-c)<(5 if c in (199,209) else 7)]
      return vals[0] if len(vals)==1 else ''
     result=(page,[item(c) for c in cols])
     out[code]=result if code not in out else None
 return out
combined=scan(full,[(10,61,58),(43,60,117),(90,91,114),(96,96,110)])
single={**scan(dynamic,[(10,61,0)]),**scan(clamp,[(43,60,0),(90,91,0),(96,96,0)])}
indexed={x[0]:x[1:4] for x in tables['clamps']+tables['dynamic'] if x[0].split('-')[0] in ['RY3','RY4','RP5','PA4','PA6']}
for key,row in parts.items():
 if key.startswith(('PA8-','PA22-','PA23-')):indexed[key]=(row['p'],row['nb'],row.get('od'))
for b in [15,20,25,32,40,50,65,80,100,125,150,175,200,250,300,350,400,450,500,600,750]:indexed['PA10-'+str(b)]=(91,b,None)
held={}
rows=[]
def reconcile(code,page,nb,od):
 if code=='PA6-150-4-600':return 'Catalogue OD 168.0 differs from PDMS 168.3 mm'
 f=code.split('-')[0]
 if not single.get(code) or single[code]!=combined.get(code) or page!=single[code][0]:return 'Publication mismatch or missing code'
 text=single[code][1]
 if not all(text):return 'Drawing columns incomplete'
 if nb!=int(code.split('-')[1]):return 'Index DN mismatch'
 if f=='PA10':
  n,a,b,c,r,m,t,u=text
  if not re.fullmatch(r'\d+x\d+',t) or not re.fullmatch(r'\d+x\d+',u):return 'Strap section ambiguous'
  top,tt=map(float,t.split('x'));bottom,bt=map(float,u.split('x'))
  values=[float(a),float(b.lstrip('M')),float(c.lstrip('M')),float(r),max(top,bottom),float(m),tt,bt]
  if top!=bottom:return 'Check unequal hanger bands'
 elif f=='PA8':
  n,thread,opening,pitch,h,end=map(float,text)
  if pitch!=opening+thread or parts[code]['box']!=[pitch,h+end,thread]:return 'Check pitch, thread or leg dimensions'
  values=[opening,pitch,h,end,thread]
 elif f in ('PA22','PA23'):
  n,printed,a,b,c,d,e,r,width,g=map(float,text)
  if od!=printed or parts[code]['box']!=[c,a,width]:return 'Hold-down section mismatch'
  if r<od/2 or a<=0 or c<=b or b<=od:return 'Check published OD, radius or base'
  values=[a,b,c,d,width,r,e,g]
 else:
  printed,*vals=map(float,text)
  if printed!=od:return 'Outside diameter mismatch'
  n=nb
  if f in ['PA4','PA6']:
   a,b,c,emin,emax,fmin,fmax=vals
   if emin>emax or fmin>fmax or fmin<=od:return 'The published minimum E exceeds the maximum. Request corrected riser limits.'
   values=[a,b,c,emax,emin,fmin,fmax]
  else:
   a,b,c,d=vals[:4]
   if c<=od/2+a/2 or (f!='RP5' and vals[-1]<=od):return 'Review pin and pipe clash or yoke span'
   values=[a,b,c,d,max(vals[3:5]),*vals[5:]]
 if float(n)!=nb:return 'Inconsistent DN'
 if not od:
  if len(odmap[nb])!=1:return 'Missing or conflicting PHS OD cross-reference'
  od=next(iter(odmap[nb]))
  if f=='PA10' and (values[3]<od/2 or values[0]<=od/2+values[2]/2):return 'The published cradle radius or pin offset does not clear the pipe.'
  if f=='PA8' and values[0]<od:return 'Check U-bolt opening'
 if min(values)<=0:return 'Non-positive dimension'
 rows.append(['PA22' if f=='PA23' else f,code,page,nb,od,*values,*([0]*(8-len(values)))])
for key,items in indexed.items():
 try:why=reconcile(key,*items)
 except ValueError:why='Non-numeric drawing dimension'
 if why:held[key]=why
# Reference geometry approved for a specific edition and paired PDMS design table.
# The private PHS workbook and PDMS archive are deliberately excluded from distribution.
review=read(here/'review.json')
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert digest(clamp)==review['sources']['PIPECLAMPS ANCILLARIES LOAD GROUP.pdf']
assert digest(full)==review['sources']['Catalogue_phspl_new_2020.pdf']
assert digest(here/'verified.csv')==review['schedule']
held.update(review['held'])
risers={k:(p,n,o) for k,p,n,o,*_ in tables['clamps'] if k.startswith('PA7-')}
with (here/'verified.csv').open() as stream:
 for family,key,page,nb,*row in csv.reader(stream):
  n=int(nb)
  od,a,b,c,d,e,f,g,h=map(float,row)
  assert key.startswith(family+'-') and int(key.split('-')[1])==n and key not in held
  if family=='PA7':
   assert risers[key]==(int(page),n,od) and 0<od<c<f<=g and 0<e<=d and min(a,b)>0
  else:
   assert family in ['PA20','PCL'] and odmap[n]=={od} and parts[key]['nb']==n
   assert parts[key]['box']==([a,c,b] if family=='PA20' else [c]*3)
   assert 0<od<=d and c>d/2+f and e>=max(b,g) and min(a,b,f,g,h)>0
  rows.append([family,key,int(page),n,od,a,b,c,d,e,f,g,h])
assert len(set(r[1] for r in rows))==len(rows)
rows.sort()
with (here/'contacts.csv').open('w',newline='') as out:
 w=csv.writer(out,lineterminator='\n')
 w.writerow(['family','code','page','DN','OD','A','B','C','D','span','F','G','H'])
 w.writerows(rows)
schem={r[1]:[r[4],r[9],*([r[8],r[10],r[11],r[5]] if r[0] in ('PA4','PA6','PA7') else [])] for r in rows}
(source/'pipeContacts.json').write_text(json.dumps(schem,separators=(',',':')))
audit=dict(books={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [clamp,dynamic,full]},eligible=Counter(r[0] for r in rows),held=held)
(source/'pipeHolds.json').write_text(json.dumps(held,sort_keys=True,separators=(',',':')))
(here/'contacts.json').write_text(json.dumps(audit,indent=2)+'\n')
print(len(rows),audit['eligible'],len(held),Counter(held.values()))
print(list(held.items())[:5])
# The PBH base uses a distinct welded plate arrangement on A97 and B207.
def bases(book,page):
 with pymupdf.open(book) as doc:
  words=doc[page-1].get_text("words")
  for x,y,_,_,key,*_ in words:
   if not re.fullmatch('PBH-[0-9]+',key):continue
   row=[]
   for c in (37,65,93,122,149):
    [v]=[t for xx,yy,_,_,t,*_ in words if abs(xx-x-c)<5 and abs(yy-y)<1.7]
    row.append(int(v))
   n,a,b,c,length=row
   assert parts[key]['box']==[c,a,b] and parts[key]['nb']==n
   yield [key,n,a,b,c,length]
heavy=list(bases(clamp,97))
assert heavy==list(bases(full,207)) and len(heavy)==21
with (here/'bases.csv').open('w',newline='') as out:
 w=csv.writer(out,lineterminator='\n')
 w.writerow(['code','DN','A','B','C','D'])
 w.writerows(heavy)
