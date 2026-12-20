"""Rebuild supplementary sizing data from the shipped PDF text. Run from site/.
Only consume known table layouts, retaining figure, PDF page and original identifiers.
No interpolation. Reject conflicting force columns or missing fields."""
import json,re,math
from pathlib import Path
from collections import Counter
books=json.loads(Path('public/pages.json').read_text(encoding='utf8'))
def lines(i,b='A'):
    k=dict(V='variable-effort-supports',A='pipeclamps-ancillaries-load-group',B='complete',K='phspl-cryogenic',D='dynamic-restraints',L='low-friction-barings')[b]
    return books[k][i-1].splitlines()
def fmt(n):return int(n) if n==int(n) else n
def dual(kg,kn):
    k=float(kn)
    # The printed columns round conventional kgf to 9.81 N and kN to one decimal.
    return k if k>0 and min(abs(float(kg)*factor-k) for factor in (.00980665,.00981))<.061 else None
rows={}
def add(id,v,code,p,box,cap=0,**kw):
    assert all(math.isfinite(float(x)) and float(x)>0 for x in box), (code,box)
    if cap is None:return
    d=dict(id=id,v=v,code=code,p=p,box=[fmt(float(x)) for x in box],**kw)
    if cap:d['cap']=cap
    assert code not in rows,(code,d)
    rows[code]=d
# Primary dimensions are used for coordination envelopes, not fabrication profiles.
# Thread / pin hardware. Where the table only gives take-out or length, packing is schematic.
for i in [8,9,10,11,12,13,125,126,127,128,129,130]:
    for line in lines(i,'B' if i>=120 else 'A'):
        m=re.search(r'(?:UA|RA)\d+[A-E]? ?M\d+',line)
        if not m:continue
        s=re.sub(r'((?:UA|RA)\d+[A-E]?) M',r'\1M',line[m.start():])
        z=s.split()
        codes=[]
        while z and re.fullmatch(r'(?:UA|RA)\d+[A-E]?M\d+',z[0]):codes.append(z.pop(0))
        if not codes or not z:continue
        for code in codes:
            v,mm=code.split('M');r=int(mm)
            if code in rows or int(z[0].lstrip('M'))!=r:continue
            if v in ['RA4','RA5','RA6']:
                a,b,c,d,e,f=map(float,z[1:7])
                box={'RA4':[d,a,d],'RA5':[d,b,d],'RA6':[f,c,f]}[v]
                add('RA4',v,code,i,box,r=r,fit=True);continue
            # Extract trailing load in kgf, kN and group, ignoring illustration lettering.
            candidates=list(re.finditer(r' (?=(\d+) (\d+(?:\.\d+)?) (\d{1,2})(?:$| [^0-9]))',' '.join(z)))
            caps=[dual(x[1],x[2]) for x in candidates if dual(x[1],x[2])]
            if not caps:continue
            cap=caps[-1]
            f=lambda j:float(z[j])
            try:
                if v=='UA1':
                    a,b,c=z[4].split('✕');box=[a,b,c]
                elif v in ('UA2','UA3'):box=[f(1),f(2),f(3)]
                elif v=='UA4':box=[f(6),f(1),float(z[5].split('✕')[0])]
                elif v=='UA5':box=[f(1),f(3),f(1)]
                elif v=='RA1':box=[r,f(1),r]
                elif v=='RA7':box=[r,f(1),r]
                elif v=='RA7A':box=[f(1),f(3),f(1)]
                elif v in ('RA7B','RA8B','RA8C'):box=[r,f(1),r]
                elif v in ('RA8','RA8A'):box=[f(3),f(1),f(3)]
                elif v in ('RA8D','RA8E'):box=[f(6),f(7),f(4)]
                elif v=='RA9':box=[f(1),f(2),f(1)]
                elif v=='RA10':box=[f(2),f(3),f(2)]
                elif v=='RA11':box=[f(2),f(4)+f(5)+f(6),f(2)]
                elif v=='RA12':box=[f(10),f(9),f(10)]
                elif v=='RA13':box=[f(1),f(4),f(5)]
                elif v in ('RA13A','RA13B'):box=[f(4),f(2),f(6)]
                elif v=='RA14':box=[f(1),f(3),f(3)]
                elif v=='RA15':box=[f(1),f(2)+f(3),f(3)]
                elif v=='RA15A':box=[f(1),f(3),f(4)]
                else:continue
            except (ValueError,IndexError):continue
            parent={'RA8A':'RA8','RA8B':'RA8-PIPE','RA8C':'RA8-PIPE','RA8D':'RA8-PROFILE','RA8E':'RA8-PROFILE','RA10':'RA9','RA12':'RA11','RA13A':'RA13','RA13B':'RA13','RA15A':'RA15','RA7A':'RA7','RA7B':'RA7'}.get(v,v)
            add(parent,v,code,i,box,cap,r=r)
for s in lines(88):
    for m in re.finditer(r'RA16 M(\d+) RA16 AM\1 \1 (\d+) (\d+) (\d+) (\d+) (\d+) ([\d.]+)',s):
        r=int(m[1])
        for v in ['RA16','RA16A']:add('RA16',v,v+'M'+str(r),88,[int(m[5])+2*r,m[2],r],dual(m[6],m[7]),r=r)
    m=re.search(r'UA6-(\d+) \d+ \d+ M(\d+) (\d+) ([\d.]+)',s)
    if m:
        j=int(m[1]);r=int(m[2])
        add('UA6','UA6','UA6-'+str(j),88,[152 if j<=3 else 178,r*2,r*2],dual(m[3],m[4]),r=r,flange=203 if j<=3 else 254)
for s in lines(88)[53:59]:
    for m in re.finditer(r'(\d+) (\d+) (\d+) (\d+\.\d+)',s):
        for v in ['RA17','RA18','RA17A','RA18A','RA19']:
            r=int(m[1])
            add('RA17' if v=='RA18' else v,v,v+'M'+str(r),88,[int(m[2])+2*r,r,r],dual(m[3],m[4]),r=r)
for i in [90,91,92,93,94,95,96,97,99,100,101,102,103,104,105]:
    for line in lines(i):
        if i==94: line=re.sub(r' (PA19-)','\n'+r'\1',line)
        for s in line.splitlines():
            m=re.search(r'\b(PA\d+|PB[HL]|PCL|PR\d|PCS [A-F]|PAL A)-(\d+)(?:-(\d+))?\b',s)
            if not m:continue
            code,v,nb=m[0],m[1],int(m[3] or m[2])
            z=s[m.end():].split()
            if code in rows or not z:continue
            if m[3] or v=='PAL A':
                if m[3] and z.pop(0)!=v+'-2-'+str(nb):continue
                if v=='PAL A':z=z[2:]
            if v=='PA21':
                if len(z)!=12:continue
                for j,ht in enumerate([500,1000,1500,2000,2500,3000]):
                    add(v,v,code+' · H'+str(ht),i,[z[2],ht,z[2]],float(z[6+j])*.00980665,height=ht)
                continue
            if not z or z[0]!=str(nb):continue
            if v=='PR6' and z[2]!='hole':z.insert(2,'pair')
            f=lambda j:float(z[j])
            force=lambda j:dual(z[j],z[j+1])
            try:
                if v in ('PA8','PA9'):
                    if len(z)!=10:continue
                    add('PA8',v,code,i,[f(4),f(5)+f(6),f(2)],f(7)*.00980665,nb=nb,lateral=f(8)*.00980665,axial=f(9)*.00980665)
                elif v in ('PA11','PA12','PA13','PA14','PA18','PA19'):
                    ax=force(7)
                    add({'PA12':'PA11','PA14':'PA13','PA19':'PA17'}.get(v,v),v,code,i,[f(1),f(2),f(3)],force(5),nb=nb,axial=ax,transverse=force(9) if v in ('PA18','PA19') else None)
                elif v in ('PA15','PA16','PA17') and m[3]:
                    for j in [0,1]:
                        k=v+'-'+str(j+1);c=k+'-'+str(nb)
                        if v=='PA15':add(v,k,c,i,[f(1+j),f(1+j),f(3)],force(5+4*j),nb=nb,transverse=force(7+4*j))
                        if v=='PA16':add('PA16-STRAP',k,c,i,[f(1),f(2+j),f(4)],force(6+2*j),nb=nb)
                        if v=='PA17' and force(6+2*j):add(v,k,c,i,[f(1+j),f(3),f(4)],nb=nb,transverse=force(6+2*j))
                elif v=='PA20':add(v,v,code,i,[f(2),f(3),f(4)],force(7),nb=nb)
                elif v in ('PA22','PA23'):
                    add('PA22',v,code,i,[f(4),f(2),f(8)],nb=nb,od=f(1),fit=True)
                elif v in ('PBL','PBH','PCL'):
                    box=[f(3),f(1),f(2)] if v!='PCL' else [f(1),f(1),f(1)]
                    add('PBL' if v=='PBH' else v,v,code,i,box,force({'PBL':4,'PBH':5,'PCL':2}[v]),nb=nb)
                elif v=='PA16' and i==99:
                    w,d=re.split('[xX×]',z[1])
                    add('LUG',v,code,i,[w,f(4),d],force(7),nb=nb,radii=[f(4),f(5),f(6)])
                elif v.startswith('PCS'):
                    id=v.replace(' ','-')
                    add(id,id,code,i,[f(2)*2,f(1),f(3)],force(7),nb=nb,ins=[25,40,50,65,80,100][ord(v[-1])-65])
                elif v.startswith('PR'):
                    if v=='PR2' and f(1)>f(2):continue # PR2-100 prints 153 min / 133 max
                    steel=lambda j:float(re.split('[xX×]',z[j])[0])
                    box={'PR1':lambda:[f(2),f(4),f(4)],'PR2':lambda:[f(4),f(1),f(5)],'PR3':lambda:[f(2),f(3),f(4)],'PR4':lambda:[f(1),f(4),f(4)],'PR5':lambda:[f(2),f(3),steel(4)],'PR6':lambda:[f(3),f(3),steel(5)]}[v]()
                    add(v,v,code,i,box,force({'PR1':5,'PR2':9,'PR3':8,'PR4':5,'PR5':5,'PR6':6}[v]),nb=nb,adjust=[f(1),f(2)] if v=='PR2' else None)
                elif v=='PAL A':
                    for j in (0,1):
                        key='PAL '+('B' if j else 'A')
                        add('PAL',key,key+'-'+str(nb),i,[f(1),f(2),f(3)],nb=nb,fit=True,lag=f(10))
            except (ValueError,IndexError):continue
# Require both publications to agree on force and outside diameter. Geometry differs by revision.
stand={}
for i in range(77,84):
    for s in lines(i):
        m=re.search(r'PS1-\d+-\d+-\d+',s)
        if m:
            z=s[m.end():].split()
            if len(z)>=14 and z[-7]==m[0][-3:] and z[-1].isdigit() and z[-6].isdigit():stand[m[0]]=(float(z[0]),int(z[-1]),int(z[-6]))
for i in range(194,199):
    for s in lines(i,'B'):
        m=re.search(r'PS1-(\d+)-(\d+)-(\d+)',s)
        if not m or m[0] not in stand:continue
        z=s[m.end():].split()
        types=[]
        while z and z[0] in ('T1','T2'):types.append(z.pop(0))
        if not types or len(z)<13 or z[-6]!=m[3]:continue
        od,kg,lag=stand[m[0]]
        if not z[-1].isdigit() or int(z[-1])!=kg or float(z[0])!=od:continue
        if not all(re.fullmatch(r'[\d.]+',x) for x in [z[2],z[4],z[-7]]):continue
        for j in range(1,5):
            v='PS'+str(j)
            add('PS4' if j==4 else 'PS',v,v+m[0][3:],i,[z[-7],z[4],z[2]],kg*.00980665,nb=int(m[1]),od=od,lag=lag,temp=int(m[3]),style=types[-1] if j>2 else types[0])
for s in lines(7,'D'):
    if s.startswith('RWC-'):
        z=s.split()
        if len(z)==11 and z[0]==z[2]==z[9]:add('RWC','RWC',z[0],7,[z[7],z[8],z[5]],float(z[1]),pin=int(z[3]))
cryo={}
ls=lines(2,'K')
for j in range(7,64,3):
    z=[list(map(float,s.split())) for s in ls[j:j+3]]
    assert [a[-5] for a in z]==[160,240,320]
    cryo[str(fmt(z[1][1]))]=[a[-4:] for a in z]
assert len(cryo)==19
pa7=[]
for i in [63,64]:
    s=next(x for x in lines(i) if x.startswith('Pa7 -'))
    assert s.endswith('720 720 M8–M16')
    z=s.split()
    pa7.append(['PA7'+z[1],i,int(z[1].split('-')[1]),float(z[2]),400,z[-1],720,720])
# A84 and A86, exact numbered span ticks only. Do not interpolate merged
# cells or use a blank, grey or ambiguous transition. The section is nominal.
grid={
 'TB6': ["AAAAAAABBCCC","AAAAA-BCCCDD","AAA--CCDEEEE","AABCCDEEEEFF","BBCCDEEEFF-G","DDDEE-FFGGHJ","EEEEFFGGHJ-K","GGGGGGHJJKKL","GGGGGHJ-----","JJJJJJKLL---","KKKKKKLL----","LLLLLLL-----"],
 'TB7': ["AAAAAABBBB-C","AAAA-BBBCCCC","AA-BBCCCDDDD","A-BCCCDDEEEE","ABCCDDEEE-FF","BC-DEE-FFFFG","C-DEEFFFG-HH","EEE-FFG-HHHJ","EE-F-GHHHJJJ","FFFG-HHJJ---","GGGHHHJ-----","HHHH-J------"]}
depth={'TB6':dict(zip('ABCDEFGHJKL',[125,150,175,200,250,300,350,400,450,515,600])),
       'TB7':dict(zip('ABCDEFGHJ',[75,100,125,150,200,250,300,390,430]))}
for v in ['TB6','TB7A','TB7B','TB7C']:
    id=v[:3]
    for s in lines(84 if id=='TB6' else 85):
        m=re.search(v+r'M(\d+) (\d+) (\d+) ([\d.]+) (\d+) ',s)
        if not m or m[1]!=m[2]:continue
        r=int(m[1]); refs=grid[id][int(m[5])-1]
        assert len(refs)==12,refs
        add(id,v,v+'M'+str(r),84 if id=='TB6' else 86,[r,r,r],float(m[4]),r=r,refs=refs)
spring={}
for i in (9,11,13,15,17,20,21):
    for s in lines(i,'V'):
        if not re.match(r'^VS[1-5]-H?\d+ ',s):continue
        key,*z=s.split()
        if z[0].startswith('M'):z.pop(0)
        if i==21:
            for k in range(3):
                spring[key+'-'+'ABC'[k]]=[int(z[1]),int(z[3+k]),int(z[0])]
        else:
            size=max(int(z[1]),int(z[4])) if i==20 else max(float(z[2]),float(z[3]))
            spring[key+'-F']=[size,int(z[2 if i==20 else 0]),size]
assert len(spring)==229
for code,box in spring.items(): assert min(box)>0 and max(box)<5000,(code,box)
for i in range(8):
    def value(label):
        return int(next(s for s in lines(23,'V') if s.startswith(label+' mm ')).split()[-8+i])
    spring['SWB'+str(i+1)]=[value('E'),value('DIA. D'),value('DIA. D')]
out={'rows':list(rows.values()),'cryo':cryo,'pa7':pa7,'depth':depth,'spring':spring}
Path('src/sizing.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(len(rows),dict(Counter(x['v'] for x in rows.values())))
