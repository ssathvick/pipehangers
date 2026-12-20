"""Generate the F22 training illustrations ONLY. Blender 5.3, no external add-ons.
blender -b --factory-startup --disable-autoexec -P family_blender.py -- <RA4_5_6_lock_full_washer.blend> <editable-output>
Coordinates in mm. Pipe along Y, Z up. Dimensions serve the example only.
"""
from pathlib import Path
import sys, bpy, bmesh, math, struct, gzip, hashlib, json
from math import sin, cos, pi, sqrt
from mathutils import Vector, Matrix
import numpy as np
if __name__=='__main__':
 hardware, out = map(Path,sys.argv[sys.argv.index('--')+1:])
 assert hashlib.sha256(hardware.read_bytes()).hexdigest()=='0f3bda7ac308102b31a4ed9715b6ffdd24c2b066617b8d655b7c1202241329e4'
 out.mkdir(exist_ok=True,parents=True)
home=Path(__file__).resolve().parent
R=57.15
S=(-1,1)
codes=['PS4','PA22','PAL','PTB','TR','TB8','COUNTERWEIGHT','ANCHOR','HST','HVA','HUC','HSL-TZ','SLIDE-BRONZE','SLIDE-GRAPHITE']
mat_names=['Galvanized','Vermilion','Amber','Gunmetal','Bronze','Thermal break','Resin','Graphite','Reference pipe']
colors=['a5bdcd','cc4d14','ff851a','283f54','cc8038','e6dbc1','18b4af','3e4549','5fa2bc']
def color(h):
 return tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
def start():
 global scene,mats,group
 bpy.ops.wm.read_factory_settings(use_empty=True)
 scene=bpy.context.scene
 scene.name=code+' | PHS demonstration'
 scene.unit_settings.system='METRIC'
 scene.unit_settings.scale_length=.001
 scene.unit_settings.length_unit='MILLIMETERS'
 scene['family']=code
 scene['scope']='Training assembly. Simulated mounting and fit. Not a production or fabrication model.'
 scene['datum']='Y pipe axis through origin. DN100 reference OD 114.3 mm.'
 mats=[]
 for n,h in zip(mat_names,colors):
  m=bpy.data.materials.new(n);m.diffuse_color=color(h);m.metallic=.45;m.roughness=.34;mats.append(m)
 scene.display.shading.color_type='MATERIAL'
 scene.display.shading.show_cavity=True
 scene.display.shading.light='STUDIO'
 section('01 | Pipe interface')
def section(name):
 global group
 group=bpy.data.collections.new(name)
 scene.collection.children.link(group)
def obj(name,v,f,finish=0,bevel=0):
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update()
 bm=bmesh.new();bm.from_mesh(m);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(m);bm.free()
 o=bpy.data.objects.new(name,m);group.objects.link(o)
 m.materials.append(mats[finish]);o['finish']=finish
 if bevel:
  b=o.modifiers.new('Edge breaks','BEVEL');b.width=bevel;b.segments=2;b.limit_method='ANGLE';b.angle_limit=.55
 return o
def box(name,x,y,z,w,d,h,finish=0,bev=.7,angle=0):
 pts=[(x+a*w/2*cos(angle)-c*h/2*sin(angle),y+b*d/2,z+a*w/2*sin(angle)+c*h/2*cos(angle)) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 return obj(name,pts,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],finish,bev)
def drilled(name,x,y,z,w,d,h,holes,finish=0,bev=.8):
 plate=box(name,x,y,z,w,d,h,finish,bev)
 for px,py,rr in holes:
  bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=rr,depth=h+6,location=(px,py,z))
  cut=bpy.context.object
  mod=plate.modifiers.new('Through hole','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cut
  bpy.context.view_layer.objects.active=plate
  bpy.ops.object.modifier_apply(modifier=mod.name)
  bpy.data.objects.remove(cut,do_unlink=True)
 return plate
def sweep(name,profile,finish=0,n=40,axis='z',center=(0,0,0),a=0,b=2*pi):
 # Sweep a closed radial / axial profile. End caps also close partial rings.
 full=abs(b-a-2*pi)<1e-6
 v=[];f=[];m=len(profile);N=n if full else n+1
 for i in range(N):
  t=a+(b-a)*i/n
  for r,l in profile:
   u,q=r*cos(t),r*sin(t)
   p=(u,q,l) if axis=='z' else (u,l,q) if axis=='y' else (l,u,q)
   v.append(tuple(c+k for c,k in zip(center,p)))
 for i in range(n):
  for j in range(m):
   i1=(i+1)%N;j1=(j+1)%m
   f.append((i*m+j,i*m+j1,i1*m+j1,i1*m+j))
 if not full:f.extend([tuple(range(m)),tuple(reversed(range(n*m,N*m)))])
 return obj(name,v,f,finish)
def cyl(name,x,y,z,r,h,finish=0,n=32,axis='z',tip=None):
 bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if tip==None else tip,depth=h,location=(x,y,z),rotation=((pi/2,0,0) if axis=='y' else (0,pi/2,0) if axis=='x' else (0,0,0)))
 o=bpy.context.object;o.name=name;o.data.name=name
 for g in list(o.users_collection):g.objects.unlink(o)
 group.objects.link(o);o.data.materials.append(mats[finish]);o['finish']=finish
 return o
def tube(name,x,y,z,inner,outer,h,finish=0,axis='z',n=36):
 return sweep(name,[(inner,-h/2),(outer,-h/2),(outer,h/2),(inner,h/2)],finish,n,axis,(x,y,z))
def seat(name,y,depth,t,a,b,finish=2,r=R,n=64):
 # Tangent inner chords give true surface contact even between vertices.
 inner=r/cos((b-a)/(2*n))
 return sweep(name,[(inner,-depth/2),(r+t,-depth/2),(r+t,depth/2),(inner,depth/2)],finish,n,'y',(0,y,0),a,b)
def hexbolt(x,y,z,h,r=5):
 cyl('Shank',x,y,z,r,h+7,0,18)
 cyl('Bolt head',x,y,z+h/2+3,r*1.72,6,0,6)
 cyl('Washer',x,y,z+h/2,r*1.95,1.6,3,24)
 cyl('Hex nut',x,y,z-h/2-2,r*1.7,6,0,6)
def orig(n,x,y,z,s=1):
 verts,faces=originals[n]
 o=obj(n,[(x+vx*s,y+vy*s,z+vz*s) for vx,vy,vz in verts],faces,0)
 o['source']=hardware.name+' / '+n
def nut(x,y,surface,s=1):
 orig('RA6M12',x,y,surface+1.25*s,s)
 orig('RA5M12',x,y,surface+7.5*s,s)
def saddle(y=0,d=114,angle=1.03,finish=2,t=7):
 return seat('Curved pipe seat',y,d,t,1.5*pi-angle,1.5*pi+angle,finish)
def shoe(d=144):
 saddle(0,d)
 for y in [-d*.33,d*.33]:
  for s in S:
   box('Load web',s*29,y,-75,8,10,39,2,.6)
  box('Tie plate',0,y,-86,65,10,14,2)
 box('Sole plate',0,0,-99,112,d+8,10,2)
def clamp(y=0,d=30):
 for j in (0,1):
  seat('Split band',y,d,7,pi*j+.025,pi*(j+1)-.025)
  for s in S:box('Split ear',s*73,y,(1-2*j)*5.1,31,d,7,2)
 for s in S:hexbolt(s*76,y,0,19,5)
def ps4():
 for y in (-84,84):
  for k in range(4):
   a=k*pi/2
   seat('Guide quadrant',y,28,7,a-pi/4+.035,a+pi/4-.035,2,n=36)
   box('Guide web',92*cos(a),y,92*sin(a),59,28,11,2,.8,a)
   j=a+pi/4
   for s in S:box('Lug',74*cos(j)-s*5*sin(j),y,74*sin(j)+s*5*cos(j),33,28,6,2,.7,j)
   for l,r,h,N in [(0,4.6,22,18),(11,8.2,6,6),(-11,8.2,6,6)]:
    o=cyl('Quadrant fastener',78*cos(j)-l*sin(j),y,78*sin(j)+l*cos(j),r,h,0,N)
    o.rotation_euler.y=-j
 section('02 | Orthogonal guide faces')
 for k in range(4):
  a=k*pi/2
  box('Guide shoe',126*cos(a),0,126*sin(a),10,207,95,0,1.2,a)
  box('Slide liner',133*cos(a),0,133*sin(a),4,200,90,3,.4,a)
def pa22():
 seat('Strap crown',0,45,10,0,pi,2,59)
 seat('Illustrative removable liner',0,43,1.85,0,pi,3)
 for s in S:
  box('Straight shank',s*64,0,-16.5,10,45,33,2,.25)
  a=pi if s>0 else 1.5*pi
  sweep('Bent foot',[(12,-22.5),(22,-22.5),(22,22.5),(12,22.5)],2,20,'y',(s*81,0,-33),a,a+pi/2)
  drilled('Foot',s*105.5,0,-50,49,45,10,[(s*105,0,9.5)],2,.45)
  cyl('Fixing stud',s*105,0,-52,7.7,56)
  nut(s*105,0,-45,1.26)
  cyl('Bolt head',s*105,0,-78,13.9,9,0,6)
def pal():
 for y in (-55,55):clamp(y,27)
 section('02 | Alignment ribs and outer housing')
 for k in range(4):
  a=pi/4+k*pi/2
  for y in (-55,55):
   box('Radial guide',85*cos(a),y,85*sin(a),43,21,7,0,.45,a)
 for j in (0,1):
  seat('Split outer sleeve',0,163,7,j*pi+.024,(j+1)*pi-.024,2,106,96)
  for s in S:box('Casing flange',s*126,0,(1-2*j)*6,32,163,7,2)
 for s in S:
  for y in (-55,55):hexbolt(s*130,y,0,22)
  box('Support rail',s*61,0,-118,10,162,50,0)
 box('Guide base',0,0,-148,170,185,10,3)
def trunnion(cryo):
 saddle(0,124 if cryo else 102,1.06)
 section('02 | Branch and flange')
 low=-159 if cryo else -211
 shaft=tube('Coped tubular post',0,0,(low-48)/2,34,41,-48-low,0)
 for v in shaft.data.vertices:
  if v.co.z>-49:v.co.z=-sqrt((R+7)**2-v.co.x**2)+.1
 if cryo:
  tube('Thermal break collar',0,0,-114,41,55,61,5)
  for z in (-83,-145):tube('Retention ring',0,0,z,40,57,5,3)
  for z in (-154,-173):cyl('Flange',0,0,z,82,10,2,64)
  cyl('Isolation pad',0,0,-163.5,76,9,5,56)
  cyl('Neck',0,0,-194,42,32,0)
  for i in range(8):
   a=i*pi/4
   hexbolt(67*cos(a),67*sin(a),-164,33,5)
 else:
  cyl('Vent boss',41,0,-183,10,9,3,24,'x')
  cyl('Vent opening',46,0,-183,6,2,7,24,'x')
  for s in S:
   # Tapered gussets, tangent to the outside of the post.
   pts=[(s*x,y,z) for y in (-4,4) for x,z in [(40,-211),(79,-211),(40,-146)]]
   obj('Gusset',pts,[(0,1,2),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],2)
 section('03 | Foot plate')
 top=-210 if cryo else -211
 holes=[(x*77,y*60,8) for x in S for y in S]
 drilled('Base plate',0,0,top-7,194,160,14,holes,0)
 for x,y,_ in holes:hexbolt(x,y,top-7,18,6)
 tube('Foot weld',0,0,top+3,40,47,6,1)
def weight():
 clamp(0,38)
 box('Lower clevis',0,0,72,23,20,20,0)
 cyl('Suspension rod',0,0,148,6,155)
 tube('Rod adjuster',0,0,155,5,11,39,3)
 for z in (126,175):nut(0,0,z)
 section('02 | Beam and pivot')
 for s in S:
  box('Lever cheek',-127,19*s,231,294,9,27,0,1.6)
  box('Pivot ear',-75,33*s,208,32,11,61,3,2)
 box('Fulcrum plate',-75,0,171,84,103,12,3)
 for x in (-105,-45):
  for y in (-38,38):hexbolt(x,y,171,15)
 for x in (-254,-75,0):
  cyl('Pivot pin',x,0,231,10,91,0,36,'y')
  for s in S:cyl('Keeper',x,s*45,231,14,6,3,6,'y')
 section('03 | Adjustable weight stack')
 cyl('Weight rod',-254,0,156,8,153)
 for i in range(7):
  tube('Counterweight disc',-254,0,81+i*13,9,59,12,0 if i<6 else 2,'z',60)
 nut(-254,0,165,1.3)
 cyl('Retainer',-254,0,71,18,10,3,6)
def tb8():
 saddle(0,130)
 box('Cradle spine',0,0,-74,22,116,22,2)
 section('02 | Spreader beam')
 for j in S:
  box('Beam web',0,42*j,-114,354,7,47,3)
  for z in (-88,-140):box('Beam flange',0,42*j,z,354,52,7,0)
 for j in S:
  section('03 | Batten '+str(j))
  x=j*136
  for z in (-79,-149):
   drilled('TB8 batten plate',x,0,z,74,148,10,[(x,0,11)],2)
  cyl('Tie rod',x,0,-12,8.7,332)
  nut(x,0,-74,1.45);nut(x,0,-175,1.45)
  cyl('Rod ferrule',x,0,137,15,34,3,6)
  for y in (-44,44):hexbolt(x,y,-114,83,5)
def slide(bronze):
 shoe(145)
 section('02 | Sliding bearing')
 box('Polished mating plate',0,0,-110,208,206,12,0,1.3)
 box('Bronze insert' if bronze else 'Graphite insert',0,0,-124,144,148,16,4 if bronze else 7,1.2)
 box('Backing plate',0,0,-138,177,178,12,3)
 for s in S:
  box('Edge retainer',78*s,0,-129,10,136,6,0)
  for y in (-73,73):hexbolt(78*s,y,-138,13,4)
 if bronze:
  for x in (-45,0,45):cyl('Lubrication port',x,-74,-124,3,2,3,18,'y')
 else:
  for x in (-38,38):box('Pad joint',x,0,-124,1.2,148.5,15,3,.1)
def thread(x,y,low,high,r):
 # A continuous raised helical crest on the exposed thread.
 pitch=3.5; turns=(high-low)/pitch;n=int(turns*16)
 v=[];f=[]
 for i in range(n+1):
  a=i*2*pi*turns/n;z=low+i*(high-low)/n
  for rad,dz in [(r-.3,-1.25),(r+.8,0),(r-.3,1.25)]:
   v.append((x+rad*cos(a),y+rad*sin(a),z+dz))
  if i>0:
   for j in range(3):
    m=3*i+j;k=3*i+(j+1)%3;f.append((m-3,k-3,k,m))
 f.extend([(0,2,1),(n*3,n*3+1,n*3+2)])
 obj('Thread',v,f,0)
def anchor(kind):
 saddle(0,104)
 for s in S:box('Seat rib',25*s,0,-73,10,96,33,2)
 drilled('Mounting plate',0,0,-98,217,122,17,[(s*76,0,11) for s in S],0,1.4)
 for side in S:
  x=side*76
  variant=('HST' if side<0 else 'HVA') if kind=='ANCHOR' else kind
  section('02 | '+variant+' fixing '+str(side))
  cyl('Stud',x,0,-155,8,185,0,32)
  nut(x,0,-89.5,1.37)
  thread(x,0,-71,-63,8)
  if variant=='HVA':
   thread(x,0,-244,-110,8)
   # Partial cutaway leaves the embedded thread visible.
   sweep('Bond layer cutaway',[(9,-250),(13,-250),(13,-107),(9,-107)],6,42,'z',(x,0,0),-.5,pi+1)
   cyl('Resin end',x,0,-250,13,3,6)
  elif variant=='HST':
   thread(x,0,-167,-108,8)
   tube('Wedge retainer',x,0,-215,8.1,10.8,9,3)
   for k in range(3):
    sweep('Expansion clip',[(8,-214),(10,-214),(13,-238),(10,-238)],2,12,'z',(x,0,0),k*2*pi/3+.07,(k+1)*2*pi/3-.07)
   cyl('Cone',x,0,-240,13,20,0,40,8)
  else:
   wide=variant=='HUC'
   tube('Sleeve',x,0,-160,8.1,12,107,0)
   for z in (-132,-201,-211):tube('Sleeve band',x,0,z,11.9,12.8,3,3)
   if not wide:tube('Spacer',x,0,-157,12,14,34,2)
   for k in range(4):
    sweep('Undercut segment' if wide else 'Sleeve segment',[(8,-213),(12,-213),(12,-222),(21 if wide else 14,-244),(17 if wide else 11,-244),(8,-224)],2 if wide else 0,10,'z',(x,0,0),k*pi/2+.045,(k+1)*pi/2-.045)
   cyl('Expansion cone',x,0,-238,19 if wide else 12,24,3,36,8)
def build(code):
 if code=='PS4':ps4()
 elif code=='PA22':pa22()
 elif code=='PAL':pal()
 elif code in ('PTB','TR'):trunnion(code=='TR')
 elif code=='TB8':tb8()
 elif code=='COUNTERWEIGHT':weight()
 elif code.startswith('SLIDE-'):slide(code=='SLIDE-BRONZE')
 else:anchor(code)
def read_hardware():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 with bpy.data.libraries.load(str(hardware.absolute()),link=False) as (_,to):
  to.objects=['RA5M12','RA6M12']
 for item in to.objects:bpy.context.scene.collection.objects.link(item)
 bpy.context.view_layer.update()
 graph=bpy.context.evaluated_depsgraph_get()
 for item in to.objects:
  ev=item.evaluated_get(graph);mesh=ev.to_mesh()
  verts=np.array([tuple(ev.matrix_world@p.co) for p in mesh.vertices])*1000
  verts-=(verts.min(axis=0)+verts.max(axis=0))/2
  assert 21<np.ptp(verts,axis=0)[0]<27
  originals[item.name]=(verts,[tuple(f.vertices) for f in mesh.polygons])
  ev.to_mesh_clear()
originals={}
if __name__=='__main__':
 read_hardware()
 binary=bytearray(b'PHSFAM01'+bytes([len(codes)]))
 meta={}
 for code in codes:
  start();build(code)
  bpy.context.view_layer.update()
  parts=sorted([o for o in scene.objects if o.type=='MESH'],key=lambda o:o.name)
  assert 8<=len(parts)<180,(code,len(parts))
  section('Reference only | Excluded from plugin')
  pipe=tube('Reference pipe OD 114.3',0,0,0,R-5,R,440,8,'y',80)
  pipe.hide_render=True;pipe.display_type='WIRE';pipe.hide_set(True)
  axis=bpy.data.objects.new('Pipe centre · Y axis',None);axis.empty_display_type='ARROWS';axis.empty_display_size=40;group.objects.link(axis)
  for area in bpy.context.screen.areas:
   if area.type=='VIEW_3D':
    sp=area.spaces.active;sp.region_3d.view_distance=670 if code=='COUNTERWEIGHT' else 535
    sp.region_3d.view_location=(-75,0,88) if code=='COUNTERWEIGHT' else (0,0,-82 if code in ('TR','PTB','HST','HVA','HUC','HSL-TZ','ANCHOR') else -22)
    sp.clip_end=20000;sp.shading.color_type='MATERIAL';sp.shading.show_cavity=True;sp.overlay.show_floor=False
  bpy.ops.object.select_all(action='DESELECT')
  bpy.context.view_layer.objects.active=parts[0]
  scene['authoring']='New Blender illustration based on PHS references. Pipe axis Y. All dimensions simulated.'
  filename='Demo-'+code+'.blend'
  bpy.context.preferences.filepaths.save_version=0
  bpy.ops.wm.save_as_mainfile(filepath=str((out/filename).absolute()),compress=True)
  graph=bpy.context.evaluated_depsgraph_get()
  binary.extend(bytes([len(code)])+code.encode()+bytes([len(parts)]))
  info={'file':filename,'origin':'New Blender model for the F22 demo','sources':sorted({p['source'] for p in parts if 'source' in p}),'parts':[]}
  for item in parts:
   ev=item.evaluated_get(graph);mesh=ev.to_mesh();mesh.calc_loop_triangles()
   v=np.array([tuple(ev.matrix_world@p.co) for p in mesh.vertices],dtype='<f4')
   f=np.array([tuple(x.vertices) for x in mesh.loop_triangles],dtype='<u2')
   assert 3<=len(v)<65535 and len(f) and np.all(np.isfinite(v)) and np.max(np.abs(v))<500
   a,b,c=v[f].transpose(1,0,2);f=f[np.any(np.cross(b-a,c-a)!=0,axis=1)]
   assert len(f),item.name
   info['parts'].append({'name':item.name,'triangles':len(f)})
   binary.extend(struct.pack('<BHI',item['finish'],len(v),len(f))+v.tobytes()+f.tobytes())
   ev.to_mesh_clear()
  meta[code]=info
  print('EXPORTED',code,len(parts),sum(x['triangles'] for x in info['parts']),flush=True)
 (home/'family-art.bin.gz').write_bytes(gzip.compress(binary,mtime=0))
 (home/'family-art.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
