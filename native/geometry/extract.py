"""Reconcile PHS catalogue drawing dimensions. Only matching records enter the plugin."""
import hashlib,csv,sys,json,re,collections
from pathlib import Path
import pymupdf
here=Path(__file__).resolve().parent
source,clamps,index=map(Path,sys.argv[1:])
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def extract(path,offset):
    rows={}
    with pymupdf.open(path) as doc:
        for n in range(14,43):
            words=doc[n+offset-1].get_text('words')
            for x,y,_,_,code,*rest in words:
                if not re.fullmatch('PA[23]-[0-9]+-[0-9]+(?:-[0-9]+)?',code):continue
                positions=[62,138,170,200,286,314] if code.startswith('PA2') else [59,113,135,157,204,226]
                def number(pos):
                    matches=[t[4] for t in words if abs(t[0]-x-pos)<7 and abs(t[1]-y)<2]
                    if len(matches)==1 and re.fullmatch(r'\d+\.?\d*',matches[0]):return float(matches[0])
                vals=[number(k) for k in positions]
                if code in rows:rows[code]=None
                else:rows[code]=(n,*vals)
    return rows
first=extract(source,117)
second=extract(clamps,0)
valid=[]
held={}
for code,page,nb,od,*rest in json.loads(index.read_text(encoding='utf8'))['clamps']:
    if not code.startswith(('PA2-','PA3-')):continue
    a=first.get(code)
    if not a or not all(a) or a!=second.get(code) or (page,od)!=a[:2] or nb!=int(code.split('-')[1]):
        held[code]='missing, ambiguous or inconsistent dimensions'
    elif a[4]<=od/2 or a[6]<a[2]:
        held[code]='check drawing dimensions'
    else:
        valid.append([code,nb,*a])
with (here/'clamps.csv').open('w',newline='') as out:
    w=csv.writer(out,lineterminator='\n')
    w.writerow(['code','nb','clamp_pdf_page','outside_diameter','bolt_A','gap_B','axis_C','D','width_E'])
    w.writerows(valid)
summary=dict(books={x.name:digest(x) for x in [source,clamps,index]},complete_pdf_page_offset=117,
             matched=dict(collections.Counter(r[0][:3] for r in valid)),held=held)
(here/'catalogue.json').write_text(json.dumps(summary,indent=2))
print('Matched',summary['matched'],'held',len(held),list(held)[:10])
