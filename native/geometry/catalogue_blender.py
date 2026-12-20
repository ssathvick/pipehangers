"""Blender 5.3. Build editable catalogue training scenes and export their detail
meshes. Run with --factory-startup --disable-autoexec and pass the baseline
tour, PS1 example (both from the simulation harness), packet file, and output
directory after --. Shared surfaces retain their host indices. Never used to
derive load ratings, production BOMs or connection eligibility.
"""
from pathlib import Path
import sys, bpy, math, struct, gzip, json, hashlib, io
import numpy as np
from math import pi,cos,sin,sqrt
home=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path.insert(0,str(home))
import family_blender as fb
from family_blender import box,cyl,seat,sweep,hexbolt,tube,section,drilled,obj,thread,S
src,families,packet,out=map(Path,sys.argv[sys.argv.index('--')+1:])
out.mkdir(exist_ok=True,parents=True)
def load(path):
 f=io.BytesIO(path.read_bytes())
 data={}
 while (size:=f.read(1)):
  code=f.read(size[0]).decode()
  data[code]=[]
  for _ in range(struct.unpack('<i',f.read(4))[0]):
   m,n,t=struct.unpack('<iii',f.read(12))
   v=np.frombuffer(f.read(n*4),dtype='<f4').reshape(-1,3)
   faces=np.frombuffer(f.read(t*4),dtype='<i4').reshape(-1,3)
   data[code].append((m,v,faces))
 return data
data=load(src)
data['PS']=load(families)['PS']
rows={r['code']:r for r in json.loads(packet.read_text(encoding='utf-8-sig'))}
info=json.loads((home/'family-art.json').read_text())
assert len(rows)==99 and set(rows)==set(data)
library=json.loads((home/'library.json').read_text())
tour=json.loads((home/'tour-parts.json').read_text())
meta={}
partlist={}
binary=bytearray(b'PHSCAT01'+bytes([len(data)-len(info)]))
# Drawing contact parts in the assembly, including any required insulation
# sleeve, are reused directly from the dimensioned simulation. Their native
# vertex precision and identifiers matter when the user changes the fit.
def inherit(i,body):
 m,verts,faces=body
 name='Interface' if i==0 else 'Mount' if len(faces)<100 else 'Fastener' if len(faces) in (2638,300,312) else 'Component'
 if code.startswith(('CGS','PCS')) and i==0:name='Removable insulation'
 if code.startswith('PR') and i==0:name='Roller spindle'
 if code.startswith(('RA','UA')) and i>=13:name='Rod fitting'
 if code in ('H1','VS','VSF','VSG','HFMT','RS','HS') and len(faces)>700:name='PHS body'
 name=f'{i+1:02} | {name}'
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(verts.tolist(),[],faces.tolist());mesh.update()
 o=bpy.data.objects.new(name,mesh);fb.group.objects.link(o)
 o['basis']=i;o['finish']=m
 mesh.materials.append(fb.mats[m])
 return o
def stud(x,y,z,r=6,h=18):
 cyl('Bolt stud',x,y,z,r,h,0,20)
 cyl('Keeper nut',x,y,z+h*.25,1.58*r,h*.32,0,6)
 tube('Bearing washer',x,y,z+h*.06,r,1.95*r,2,3)
def coil(i,horizontal=False):
 # Derive the two spring seats from the existing support. Wind the wire
 # between them with an elliptical cross section in the case envelope.
 _,v,_=pieces[i]
 lo,hi=v.min(axis=0),v.max(axis=0);center=(lo+hi)*.5
 ax=0 if horizontal else 2
 a,b=[j for j in range(3) if j!=ax]
 radii=(hi-lo)/2
 wire=min(6.25,radii[a]*.14,radii[b]*.15)
 turns=7 if horizontal else 8
 n=turns*44
 vv=[];ff=[]
 for k in range(n+1):
  t=2*pi*turns*k/n
  for j in range(10):
   p=2*pi*j/10;pt=center.copy()
   pt[a]+=(radii[a]-wire+wire*cos(p))*cos(t)
   pt[b]+=(radii[b]-wire+wire*cos(p))*sin(t)
   pt[ax]+=(2*k/n-1)*(radii[ax]-wire)+wire*sin(p)
   vv.append(tuple(pt))
   if k:
    p0=k*10+j;p1=k*10+(j+1)%10
    ff.append((p0-10,p1-10,p1,p0))
 ff.extend([tuple(range(10)),tuple(range(10*n,10*n+10))])
 obj('Helical compression spring',vv,ff,2)
 drop.add(i)
 for sign in S:
  at=center.copy();at[ax]+=sign*(radii[ax]-2)
  tube('Ground spring seat',*at,radii[a]*.44,radii[a]+1,5,3,'x' if horizontal else 'z')
 if not horizontal:
  x,y,z=center
  box('Travel scale',x,y-radii[1]-4,z,16,4,(hi[2]-lo[2])*.95,0,.5)
  for j in range(-5,6):
   box('Travel graduation',x-2,y-radii[1]-6,z+j*(hi[2]-lo[2])*.078,11 if j%5==0 else 6,1.2,1.1,3,.1)
  box('Travel pointer',x+8,y-radii[1]-7,z+6,13,3,5,1,.3)
def roller():
 no=int(code[2]);w=144 if no==1 else 195 if no==4 else 232
 rad=24 if no==4 else 34
 z=-r-rad;cut=9 if no==4 else 23
 drop.update(range(1,41))
 profile=[(10,-w/2)]
 step=w/96
 for j in range(-48,49):
  x=j*step
  q=min(r,max(0,abs(x)-step))
  rise=min(cut,r-sqrt(max(0,r*r-q*q)))
  edge=min(1,(48-abs(j))*.75)
  profile.append((rad+rise-2*(1-edge),x))
 profile.append((10,w/2))
 sweep('Contoured roller barrel',profile,2,64,'x',(0,0,z))
 for side in S:
  for extra,inner,outer,width,paint in [(2,10,rad-2,4,3),(6,10,20,5,0),(27,10,17,5,3)]:
   tube('Bearing race',side*(w/2+extra),0,z,inner,outer,width,paint,'x')
  cyl('Spindle lock',side*(w/2+32),0,z,14,7,0,6,'x')
  if no in (1,4):continue
  post=w/2+14
  cyl('Bearing cap',side*post,0,z,25,17,3,32,'x')
  for dy in S:cyl('Pedestal screw',side*(post+9),dy*22,z-16,4,6,0,6,'x')
  if no in (2,5):
   low=z-(254 if no==2 else 183)
   cyl('Height screw',side*post,-30,low+136,6,42,0)
   thread(side*post,-30,low+119,low+153,6)
   cyl('Setting nut',side*post,-30,low+128,10,9,3,6)
  low=z-(254 if no==2 else 183 if no==5 else 210 if no==6 else 83)
  for y in S:hexbolt(side*(w/2+21),y*59,low-9,20,6)
def pad():
 outer=r+row['insulation']
 if code.startswith('PCS'):
  length=160 if code=='PCS' else 220
  z=-outer-5
  # Preserve the radius of the saddle. The edge strips are outside the liner.
  for j in S:
   seat('Saddle edge band',j*(length/2-6),10,3,1.17*pi,1.83*pi,0,outer+5)
   box('Longitudinal stiffener',j*.68*outer,0,z-20,6,.6*length,20,3)
   for y in S:hexbolt(j*.74*outer,y*.379*length,z-35,12,4)
  return
 z=-outer-65
 for j in S:
  for k in S:
   hexbolt(j*132,k*140,z-20,20,6)
   box('Keeper block',j*67,k*92,z+5,16,53,10,3)
  seat('Shell end seal',j*144,10,4,0,2*pi,3,outer+.3,80)
  box('Lateral rail',j*78,0,z+3,8,230,6,0)
 if code in ('CGS-B','CGS-D'):
  for j in S:
   for y in S:stud(j*116,y*92,z+29,5,16)
def straps():
 n=['PA11','PA13','PA15','PA16-STRAP','PA17','PA18'].index(code)
 w=37+n*4;t=6+n*.65;leg=r+10+n*7
 # Filleted strap shoulders, reinforcement and weld returns.
 for j in S:
  for y in S:
   cyl('Weld return',j*(r+t+2),y*(w*.46),-leg+4,3.2,24,3,16,'x')
  if n not in (0,4):
   box('Toe reinforcement',j*(r+19),0,-leg+t+2,35,w-7,4,1,.8)
  box('Leg stiffener',j*(r+t+2),0,-leg*.48,4,8,leg*.85,2)
  if n>=4:
   seat('Liner edge',j*(w/2-4),7,2,.02,pi-.02,3,r+t)
def clasp():
 if code in ('PA2','PA3','RP5'):
  for i,(m,verts,faces) in enumerate(pieces):
   if len(faces)!=2638:continue
   z=(verts[:,2].min()+verts[:,2].max())/2
   for s in S:
    tube('Pin washer',s*(17 if code!='RP5' else 13),0,z,5.5 if code=='RP5' else 8,8.5 if code=='RP5' else 12,2.6,3,'x')
 elif code in ('PA4','PA6'):
  for m,v,t in pieces:
   if len(t)==2638:
    x=(v[:,0].min()+v[:,0].max())/2
    for j in S:tube('Riser lock washer',x,j*15,0,7.5,12,2,3,'y')
 elif code=='PA7':
  for j in S:
   for s in S:
    box('Flat bar gusset',s*197,145*j,15,83,9,14,0)
    cyl('Cross pin cap',s*250,j*151,54,14,10,3,6,'y')
 elif code=='PA8':
  drilled('U-bolt backing plate',0,0,-83.5,193,57,16,[(s*67.5,0,9.2) for s in S],0)
  for s in S:
   thread(s*67.5,0,-109,-101,7.45)
   tube('Grip washer',s*67.5,0,-65,8.1,15,3,2)
 elif code=='PA10':
  for j in S:tube('Clevis pin collar',j*69,0,101,8,13,5,3,'x')
  thread(0,0,147,161,8)
 elif code=='PA20':
  for j in S:
   box('Shoe weld bead',j*5,0,-98,6,44,5,1)
   hexbolt(j*74,0,-105,11,5)
 elif code in ('RY3','RY4'):
  z=147 if code=='RY3' else 146
  for j in S:
   tube('Pin thrust washer',11*j,0,z,6,12,2,3,'x')
   cyl('Pivot end cap',20*j,0,z,9,5,0,6,'x')
 elif code=='PCL':
  for j in S:
   for k in S:box('Base rib',j*11,k*53,-119,21,7,32,0)
def accessory():
 if code.startswith('RA'):
  if code in ['RA11','RA14','RA15','RA16','RA17','RA17A','RA18A','RA19']:
   if code=='RA11':
    tube('Rocking washer retainer',0,0,142,18,37,4,3)
    thread(0,0,189,206,7)
   elif code=='RA14':
    for j in S:
     tube('Pin washer',0,j*34,164,10,16,4,3,'y')
     cyl('Pin end',0,j*60,164,12,7,0,6,'y')
   elif code=='RA15':
    tube('Eye bushing',0,0,168,8,14,23,3,'y')
    cyl('Spade boss',0,0,226,13,12,0,6)
   else:
    if code in ('RA17A','RA18A'):
     # Reverse the crest helix for the left-hand variants.
     before=set(bpy.data.objects)
     thread(0,0,271,301,7)
     ob=next(iter(set(bpy.data.objects)-before))
     ob.scale.x=-1
    elif code=='RA19':
     for z in (162,277):tube('Double eye liner',0,0,z,10,14,34,3,'y')
    else:thread(0,0,267,301,7)
    if code!='RA19':
     tube('Locking washer',0,0,267,7.4,14,3,3)
     cyl('Thread locknut',0,0,274,13,9,0,6)
 if code=='UA6':
  box('Flange section',0,0,221,117,135,13,3)
  box('Web section',0,0,266,9,135,78,3)
  for j in S:
   cyl('Flange gripping pad',j*44,0,229,12,7,0)
   cyl('Clamping screw',j*44,0,248,7,33,0)
   cyl('Clamping head',j*44,0,266,12,9,0,6)
 if code in ('TB6','TB7'):
  for s in S:
   x=s*187
   cyl('End tie',x,0,4,8,430,0)
   for z in (-196,-89,188):
    cyl('Rod nut',x,0,z,14,12,0,6)
    tube('Flat washer',x,0,z-7,8.1,17,2.6,3)
   thread(x,0,196,217,8)
   box('End diaphragm',s*221,0,-139,8,117,85,3)
  if code=='TB6':box('Upper flange',0,0,-90,475,130,10,0)
  else:
   for j in S:box('Beam spacer',j*123,0,-139,12,39,82,3)
 if code=='PBL':
  for s in S:
   for j in S:hexbolt(s*67,j*89,pieces[-1][1][:,2].mean(),16,5)
 if code=='PA21':
  for s in S:
   for j in S:hexbolt(s*52,j*49,-306,10,5)
  tube('Stem lock',0,0,-104,11.5,21,9,3)
  cyl('Adjustment collar',0,0,-91,17,12,0,6)
 if code=='LUG':
  # Model the eye as a drilled tongue, retaining the native curved pad.
  drop.add(1)
  lug=drilled('Lug with pin bore',0,0,0,52,104,14,[(0,27,11)],2,2)
  lug.rotation_euler.x=pi/2;lug.location.z=113
  for j in S:
   tube('Cheek doubler',0,j*9,140,11,19,4,0,'y')
   box('Attachment weld',0,j*9,65,48,5,5,1)
 if code=='SL07DS':
  for j in S:
   box('Perimeter seal',j*96,0,-108,5,136,20,3)
   box('End wiper',0,j*66,-108,191,5,20,3)
   for y in S:hexbolt(j*108,y*60,-144,23,6)
 if code=='RWC':
  for j in S:
   tube('Clevis boss',221,0,j*42,9,19,6,3)
  cyl('Retained pin',221,0,0,9,101,0)
  cyl('Pin head',221,0,52,16,7,0,6)
 if code=='RSA':
  for x in (174,246):tube('Adjustment lock ring',x,0,0,29,34,8,3,'x')
  for x in (113,292):tube('Pivot liner',x,0,0,7,11,52,3,'y')
 if code.startswith('STRUT-'):
  # Complement the source barrel and eye with retainers on the clamp.
  for i,(m,v,f) in enumerate(pieces):
   if len(f)!=2638 or i>13:continue
   low,high=v.min(axis=0),v.max(axis=0)
   ax=int(np.argmax(high-low))
   center=(high+low)*.5
   for j in S:
    pt=center.copy()
    pt[ax]+=j*(high[ax]-low[ax])*.27
    tube('Collar retainer',*pt,5,9,2,0 if code=='STRUT-SS' else 3,'xyz'[ax])
def detail():
 if code in ('VSH','V1','VU1','VU2','VUB','SWB'):
  for i in {'VSH':[2,12],'VUB':[2]}.get(code,[13]):coil(i,code=='SWB')
  if code in ('VU1','VU2'):
   # Separate braces on the two return plates.
   for j in S:box('Side cheek stiffener',120,j*46,338,9,6,110,3)
 elif code.startswith('PR'):roller()
 elif code.startswith(('PCS','CGS')):pad()
 elif code in ['PA11','PA13','PA15','PA16-STRAP','PA17','PA18']:straps()
 elif code.startswith(('PA','RY','RP')) and code!='PA21' or code=='PCL':clasp()
 else:accessory()
def save():
 fb.code=code;fb.start()
 scene=fb.scene
 scene['datum']=('Z' if row['vertical'] else 'Y')+' pipe axis through origin. OD '+str(row['od'])+' mm'
 scene['scope']='Catalogue training assembly. Not for engineering or manufacture.'
 section('02 | Blender detail')
 detail()
 extras=sorted(scene.objects,key=lambda o:o.name)
 section('01 | PHS geometry and mating parts')
 keep=[inherit(i,v) for i,v in enumerate(pieces) if i not in drop]
 assert keep
 section('Reference | excluded from plugin')
 tube('Reference pipe',0,0,0,r-min(5,r*.08),r,520,8,'z' if row['vertical'] else 'y',80).hide_set(True)
 for o in fb.group.objects:o.hide_render=True
 bpy.context.view_layer.update()
 graph=bpy.context.evaluated_depsgraph_get()
 new=[];names=[];nfaces=0
 for o in extras:
  ev=o.evaluated_get(graph);me=ev.to_mesh();me.calc_loop_triangles()
  v=np.array([tuple(ev.matrix_world@p.co) for p in me.vertices],dtype='<f4')
  t=np.asarray([tuple(f.vertices) for f in me.loop_triangles],dtype='<u2')
  if ev.matrix_world.to_3x3().determinant()<0:t=t[:,::-1].copy()
  assert len(v) and len(t) and abs(v).max()<1300
  new.append((o['finish'],v,t));ev.to_mesh_clear()
 name='PHS-'+code+'.blend'
 sources=[]
 if code in tour:sources.append(tour[code]['file'])
 elif code in ('VS','VSF','H1','VSG','HFMT','RS','HS','SL07','PBL'):sources.append(library[code]['source'])
 if code=='PS':sources=['pipe_base_holder.blend','phs_clamps_horizontal.blend']
 if code.startswith('STRUT-'):sources=['rigid_strut.blend','ua1_lug.blend','ua5_ceiling_plate.blend']
 if any(len(f)==2638 for m,v,f in pieces) and 'phs_clamps_horizontal.blend' not in sources:sources.append('phs_clamps_horizontal.blend')
 kind='Original component' if code in tour or code in ('VS','VSF','H1','VSG','HFMT','RS','HS','SL07','PBL') else 'New assembly'
 if code=='PS':kind='Adapted base'
 scene['component_sources']=', '.join(sources)
 scene['origin']=kind
 bpy.ops.object.select_all(action='DESELECT')
 bpy.context.view_layer.objects.active=keep[0]
 allverts=np.vstack([v for i,(m,v,f) in enumerate(pieces) if i not in drop]+[v for m,v,t in new])
 hi=allverts.max(axis=0);lo=allverts.min(axis=0)
 for area in bpy.context.screen.areas:
  if area.type=='VIEW_3D':
   sp=area.spaces.active;sp.region_3d.view_distance=float(np.linalg.norm(hi-lo))*1.38
   sp.region_3d.view_location=(lo+hi)*.5;sp.clip_end=20000;sp.shading.color_type='MATERIAL';sp.shading.show_cavity=True;sp.overlay.show_floor=False
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str((out/name).absolute()),compress=True)
 binary.extend(bytes([len(code)])+code.encode()+bytes([len(pieces),len(drop)])+bytes(sorted(drop))+bytes([len(new)]))
 for m,v,t in new:
  binary.extend(struct.pack('<BHI',m,len(v),len(t))+v.tobytes()+t.tobytes())
 nfaces=sum(len(t) for m,v,t in new)+sum(len(t) for i,(m,v,t) in enumerate(pieces) if i not in drop)
 meta[code]=dict(file=name,kind=kind,sources=sources,parts=len(keep)+len(extras),triangles=nfaces,added=len(extras))
 partlist[code]=dict(basis=[x.name for x in keep],detail=[o.name for o in extras])
 print('SAVED',code,nfaces,len(keep),len(new),flush=True)
for code,pieces in data.items():
 if code in info:
  base=info[code]
  meta[code]=dict(file=base['file'],kind='New assembly',sources=sorted({s.split(' / ')[0] for s in base['sources']}),parts=len(base['parts']),triangles=sum(p['triangles'] for p in base['parts']),added=len(base['parts']))
  continue
 row=rows[code];r=row['od']/2;drop=set()
 save()
(home/'catalogue-art.bin.gz').write_bytes(gzip.compress(binary,mtime=0))
(out/'mesh-index.json').write_text(json.dumps(partlist,indent=2)+'\n',encoding='utf8')
(out/'catalogue-art.json').write_text(json.dumps(meta,indent=2)+'\n',encoding='utf8')
