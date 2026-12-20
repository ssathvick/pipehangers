"""Rebuild PHS weight references with PyMuPDF. Keep only matching catalogue rows with an unambiguous kgf column."""
import json,re,collections,functools,pathlib
import pymupdf
root=pathlib.Path(__file__).resolve().parents[1]
def read(name):return pymupdf.open(root/'public'/'catalogues'/(name+'.pdf'))
complete,clamp,dynamic=map(read,['complete','pipeclamps-ancillaries-load-group','dynamic-restraints'])
tables=json.loads((root/'src'/'tables.json').read_text(encoding='utf8'))
accessories=json.loads((root/'src'/'sizing.json').read_text(encoding='utf8'))['rows']
weights={}
@functools.lru_cache(None)
def words(doc,page):
 return [((x+x2)/2,(y+y2)/2,s) for x,y,x2,y2,s,*_ in doc[page-1].get_text('words')]
def get_weight(doc,page,code):
 text=words(doc,page)
 found=[y for x,y,s in text if s==code]
 if len(found)!=1:return
 y=found[0]
 labels=sorted(((v,x) for x,v,t in text if t.lower()=='weight' and 0<y-v<490),reverse=True)
 if not labels:return
 v,x=labels[0]
 if not any(s.lower()=='kgf' and abs(x-u)<3 and 0<w-v<30 and w<y for u,w,s in text):return
 values=[float(s) for u,w,s in text if abs(u-x)<6 and abs(y-w)<2.5 and re.fullmatch(r'\d+(\.\d+)?',s)]
 if len(values)==1 and 0<values[0]<5000:return values[0]
for code,page,*_ in tables['clamps']:
 if code.split('-')[0] not in ('PA2','PA3'):continue
 value=get_weight(clamp,page,code)
 if value and value==get_weight(complete,page+117,code): weights[code]=[value,page,'A']
for line in accessories:
 code,page=line['code'],line['p']
 if not (8<=page<=13 and re.match(r'^(UA|RA)\d+A?M\d+$',code)):continue
 value=get_weight(clamp,page,code)
 if value and value==get_weight(complete,page+114,code):weights[code]=[value,page,'A']
@functools.lru_cache(None)
def text(doc,page):return ' '.join(doc[page-1].get_text().split())
def clamp_weight(doc,page,code,od,temp,kn):
 t=text(doc,page)
 if t.count(code+' ')!=1 or 'Weight' not in t or 'kgf N lbs' not in t:return
 data=t.split(code+' ')[1].split()
 try:
  numbers=list(map(float,data[:13 if code.startswith('RP5') else 15]))
  if numbers[0]!=od or numbers[1]!=temp or numbers[3]!=kn:return
  kgf,n,lb=numbers[-3:]
  # Require that the three printed values could describe the same rounded weight.
  if kgf>0 and abs(n-kgf*9.80665)<=1 and abs(lb-kgf*2.20462262)<=.165:return kgf
 except (IndexError,ValueError):return
for code,page,dn,od,temp,kn in tables['dynamic']:
 value=clamp_weight(dynamic,page,code,od,temp,kn)
 if value and value==clamp_weight(complete,page+58,code,od,temp,kn):weights[code]=[value,page,'D']
def struts(doc,page,prefix,size,unit):
 key=('SIZE WEIGHT @ L = Min.' if prefix=='RS' else 'SIZE WEIGHT '+unit+' RWC-1')
 row=text(doc,page)
 if key not in row:return []
 row=row[row.index(key):]
 code=f'{prefix}-{size} '
 if code not in row:return []
 vals=[]
 for token in row.split(code)[1].split():
  if not re.fullmatch(r'\d+(\.\d+)?',token):break
  vals.append(float(token))
 return vals
for prefix in ['RS','RWC']:
 for size in range(1,12):
  kg=struts(dynamic,6,prefix,size,'kgf')
  n=struts(dynamic,7,prefix,size,'N')
  if kg!=struts(complete,64,prefix,size,'kgf') or n!=struts(complete,65,prefix,size,'N'):continue
  for i,(mass,newtons) in enumerate(zip(kg,n)):
   if prefix=='RS' and (i==0 or i>6 or i*1000>tables['struts'][size-1][4]):continue
   if prefix=='RWC' and i:continue
   if abs(mass*9.80665-newtons)<=1:
    key=f'{prefix}-{size}'+(f'@{i*1000}' if i else '')
    weights[key]=[mass,6,'D']
print(collections.Counter(re.split(r'M|-',c)[0] for c in weights),len(weights))
print({k:v for k,v in weights.items() if k in ['PA2-100-0','PA2-100-1','RY3-100-1-400','RS-3@2000','RWC-3','UA1M12']})
(root/'src'/'weightData.json').write_text(json.dumps(weights,separators=(',',':'))+'\n',encoding='utf8')
