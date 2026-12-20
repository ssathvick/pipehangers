"""Reconcile component loads against the printed PDF columns. Run from site/.
Pass a local CLH_DESPARAM.xlsx copy to refresh the movement availability masks.
Only supported travel rows are retained. Never publish the source workbook.
"""
import re,json,sys
from pathlib import Path
from decimal import Decimal
from collections import defaultdict
pages=json.loads(Path('public/pages.json').read_text(encoding='utf8'))
rows=json.loads(Path('src/sizing.json').read_text(encoding='utf8'))['rows']
out=Path('src/componentSource.json')
source=json.loads(out.read_text(encoding='utf8')) if out.exists() else {}
def lines(page):
    return pages['complete' if page>=120 else 'pipeclamps-ancillaries-load-group'][page-1].splitlines()
def lower(a,b):
    kg=Decimal(str(a));kn=Decimal(str(b))
    if not (kg>0 and kn>0 and min(abs(kg*k-kn) for k in [Decimal('.00980665'),Decimal('.00981')])<=Decimal('.061')):return 0
    return float(min(kn,kg*Decimal('.00980665')))
def pairs(seq):
    return [(int(a),float(b)) for a,b in zip(seq,seq[1:]) if a.isdigit() and re.fullmatch(r'\d+(?:\.\d+)?',b) and lower(a,b)]
def normalize(s):
    return re.sub(r'((?:UA|RA)\d+[A-E]?) M(\d+)',r'\1M\2',s.replace('RA16 AM','RA16AM'))
def find(code,p):
    for line in lines(p):
        m=re.search(r'\b'+re.escape(code)+r'\b(.*)',normalize(line))
        if m:return m[1].split()
    return []
# OCR sometimes merges two consecutive thread sizes on the same line.
rods=[]
for s in lines(124):
    m=re.match(r'(RA2M\d+) RA3M\d+ (\d+) (\d+) ([\d.]+) ',s)
    if m:
        k,t,a,b=m.groups()
        for v in ['RA2','RA3']:
            emit=v+k[3:]
            rods.append(dict(id='RA2',code=emit,v=v,p=124,box=[int(t),300,int(t)],cap=float(b),r=int(t)))
# These lines run together with diagram labels or adjacent sizes in the
# text layer. Reconstruct the rows from the printed A9, A11 and A88 tables.
assert '12 45 530 5.2' in ' '.join(find('RA1M12',9))
rods.append(dict(id='RA1',code='RA1M12',v='RA1',p=9,box=[12,45,12],cap=5.2,r=12))
for v in ['RA8','RA8A']:
    assert '24 230 39 60 2.4 2280 22.4' in ' '.join(find(v+'M24',11))
    rods.append(dict(id='RA8',code=v+'M24',v=v,p=11,box=[60,230,60],cap=22.4,r=24))
for v in ['RA16','RA16A']:
    assert '24 300 260 17 30 F2280 22.4' in ' '.join(find(v+'M24',88))
    rods.append(dict(id='RA16',code=v+'M24',v=v,p=88,box=[78,300,24],cap=22.4,r=24))
corrected={'RA1M10':(360,3.5),'RA8M20':(1580,15.5),'RA8AM20':(1580,15.5)}
loads={}
missing=[]
for r in rows+rods:
    id,k,p=r['id'],r['code'],r['p']
    if not re.match('^(UA|RA|TB|PR[56]|PA1|PBL|LUG)',id) or id=='RA4' or id=='PA10':continue
    if id=='PA16-STRAP' or id in ['PA15','PA17']:
        size=int(k.split('-')[1])-1
        parts=find(k.replace('-2-','-1-'),p)
    elif id in ('RA17','RA18A','RA17A','RA19'):
        parts=[]
    else:parts=find(k,85 if id=='TB7' else p)
    def pair(offset):
        a,b=parts[offset:offset+2]
        if not a.isdigit() or not re.fullmatch(r'\d+(?:\.\d+)?',b):return 0
        return lower(a,b)
    ratings={}
    if id in ('RA17','RA18A','RA17A','RA19'):
        # A88 bottom thread table, common to the five eye rod drawings.
        a,b={10:(105,1),12:(160,1.6),16:(285,2.8),20:(430,4.2),24:(660,6.5),30:(1080,10.6),36:(2100,20.6),42:(2950,28.9)}[r['r']]
        ratings['Vertical']=lower(a,b)
    elif id=='PA15':
        ratings={'Vertical':pair(6+size*4),'Transverse':pair(8+size*4)}
    elif id=='PA16-STRAP':ratings={'Vertical':pair(7+size*2)}
    elif id=='PA17' and k.startswith('PA17-'):ratings={'Transverse':pair(7+size*2)}
    elif id.startswith('PA'):
        ratings={'Vertical':pair(5),'Axial':pair(7)}
        if k.startswith(('PA18','PA19')):ratings['Transverse']=pair(9)
    elif id=='LUG':ratings={'Vertical':pair(7)}
    elif id=='PBL':ratings={'Vertical':pair(5 if k.startswith('PBH') else 4)}
    elif id in ('PR5','PR6'):
        ratings={'Vertical':pair(len(parts)-2)}
    elif id=='RA2':ratings={'Vertical':pair(2 if r['v']=='RA2' else 1)}
    elif id.startswith('TB'):ratings={'Vertical':pair(1)}
    else:
        # Match the printed load pair in this specific code row. Exclude the
        # previous parser's merged RA1M10 entry and use the PDF's first pair.
        hit=[(a,b) for a,b in pairs(parts) if b==r['cap']]
        if k in corrected:hit=[corrected[k]] if corrected[k] in pairs(parts) else []
        if k in ['RA16M24','RA16AM24']:hit=[(2280,22.4)]
        if hit and len(set(hit))==1:ratings['Vertical']=lower(*hit[0])
    for axis,value in ratings.items():
        original=r.get({'Vertical':'cap','Axial':'axial','Transverse':'transverse'}[axis])
        if not value or not original or abs(original-value)>max(.062,original*.0005) and k not in corrected:continue
        loads.setdefault(k,{})[axis]=value
    if k not in loads:missing.append(k)
source.update(loads=loads,rods=rods)
if len(sys.argv)>1:
    import openpyxl
    w=openpyxl.load_workbook(sys.argv[1],read_only=True,data_only=True)
    masks={}
    for sheet in w:
        rr=list(sheet.iter_rows(max_row=84,values_only=True))
        code=None
        for i,v in enumerate(rr[0]):
            if v and re.fullmatch(r'C[A-G]-\d+',str(v).strip()):code=str(v).strip()
            style=str(rr[1][i]).replace(' ','').strip()
            if style not in ['H1,H2','V1,V2','HFMT','VUB','VU1,VU2'] or not code:continue
            good=[int(r[0]) for r in rr[4:] if isinstance(r[0],(int,float)) and 40<=r[0]<=750 and r[0]%10==0 and isinstance(r[i],(int,float)) and 0<r[i]<20000]
            if good:
                masks.setdefault(code,{})[style.split(',')[0]]=good
    source['masks']=masks
print(len(loads),'load keys,',len(source.get('masks',{})),'constant sizes, exclusions',len(missing),missing[:42])
out.write_text(json.dumps(source,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf8',newline='\n')
