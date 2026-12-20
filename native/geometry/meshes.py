"""Blender 5.3 background conversion. Supply a local product folder, the PHS
web reference folder and the original suspended constant support scene after --.
Run with factory startup, disabled autoexec and --python-exit-code 1.
"""
from pathlib import Path
from mathutils import Matrix
import sys,math,hashlib,gzip,json,struct
import bpy
import numpy as np
home=Path(__file__).resolve().parent
base,ref,constant=map(Path,sys.argv[sys.argv.index('--')+1:])
tau=math.pi/2
def rotation(axis,degrees): return Matrix.Rotation(degrees,4,axis)
sources=[
 ('VS','V1_1_24',None),('VSF','VES_typeF',None),('VSG','variable_VS1_19b-typeG',None),
 ('RS','rigid_strut',rotation('Y',tau)),('HFMT','CEF_Hfmt',None),
 ('PCL','pipe_clamp_baseholder',None),('PBL','pipe_base_holder',None),
 ('BOLT','phs_clamps_horizontal',rotation('Z',tau)),
 ('H1','constant_effort_suspended',None)]
for k in ['RA1','RA2','RA4','RA7','RA8','RA9','RA13','UA1','UA2','UA3','UA4','UA5']:
 sources.append((k,k+'.glb',rotation('X',tau) if k=='UA5' else None))
def keep(key,o):
 if o.type not in ['CURVE','MESH'] or o.hide_render:return False
 if key=='H1':return any(c.name=='clh' for c in o.users_collection)
 if key=='BOLT':return o.name in ['bolt02','nut01']
 return o.name not in {'Grid','Pipe','Circle','hengeing_rod'}
def extract(k,src,rot):
 if src.endswith('.glb'):
  path=ref/src
  bpy.ops.wm.read_factory_settings(use_empty=True)
  bpy.ops.import_scene.gltf(filepath=str(path))
 else:
  path=constant if k=='H1' else base/(src+'.blend')
  bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
 if k=='H1':bpy.context.scene.frame_set(1)
 bpy.context.view_layer.update()
 graph=bpy.context.evaluated_depsgraph_get()
 # First evaluate modifiers and world transforms. Reduce each body independently.
 bodies=[]
 for raw in list(bpy.context.scene.objects):
  if not keep(k,raw):continue
  o=raw.evaluated_get(graph)
  mesh=bpy.data.meshes.new_from_object(o,depsgraph=graph)
  if not mesh or not mesh.polygons:continue
  matrix=(rot or Matrix.Identity(4))@o.matrix_world
  mesh.transform(matrix)
  if matrix.to_3x3().determinant()<0:mesh.flip_normals()
  mesh.calc_loop_triangles()
  bodies.append((raw.name,mesh,len(mesh.loop_triangles)))
 sizes=sum(math.sqrt(v) for _,_,v in bodies)
 objects=[]
 for name,mesh,n in bodies:
  o=bpy.data.objects.new('PHS display',mesh)
  bpy.context.scene.collection.objects.link(o)
  limit=max(120,int((3200 if k=='BOLT' else 11500)*math.sqrt(n)/sizes))
  if n>limit:
   mod=o.modifiers.new('Display','DECIMATE')
   mod.ratio=limit/n
  objects.append((name,o))
 bpy.context.view_layer.update()
 parts=[]
 for name,raw in objects:
  ev=raw.evaluated_get(graph);m=ev.to_mesh();m.calc_loop_triangles()
  if not m.loop_triangles:continue
  vertices=np.empty(len(m.vertices)*3,dtype=np.float32)
  m.vertices.foreach_get('co',vertices)
  faces=np.empty(len(m.loop_triangles)*3,dtype=np.int32)
  m.loop_triangles.foreach_get('vertices',faces)
  parts.append((name,vertices.reshape(-1,3),faces.reshape(-1,3)))
  ev.to_mesh_clear()
 pts=np.concatenate([v for n,v,t in parts])
 lo,hi=pts.min(axis=0),pts.max(axis=0)
 if not np.all(hi-lo>1e-7):raise ValueError(k)
 chunks=[]
 for name,v,t in parts:
  iv=np.rint(((v-lo)/(hi-lo)-0.5)*64000).astype('<i2')
  xyz,idx=np.unique(iv,axis=0,return_inverse=True)
  t=idx.ravel()[t]
  a,b,c=xyz[t].astype('int64').transpose(1,0,2)
  good=np.any(np.cross(b-a,c-a)!=0,axis=1)
  t=t[good]
  if not len(t):continue
  if len(xyz)>65534:raise ValueError('dense mesh')
  shade=1 if any(x in name.lower() for x in ('red','lock','indicator')) else 2 if any(x in name.lower() for x in ('cover','chassis','body','case','vbp')) else 0
  chunks.append((name,shade,xyz,t.astype('<u2')))
 report[k]=dict(source=src if src.endswith('.glb') else src+'.blend',sha256=hashlib.sha256(path.read_bytes()).hexdigest(),extent=(hi-lo).tolist(),objects=[n for n,_,_,_ in chunks],faces=sum(len(t) for n,s,v,t in chunks))
 return chunks
report={}
data=bytearray(b'PHS3D1')
data.extend(struct.pack('<H',len(sources)))
for k,src,r in sources:
 chunks=extract(k,src,r)
 data.extend(struct.pack('<B',len(k))+k.encode('ascii')+struct.pack('<H',len(chunks)))
 for name,shade,xyz,tri in chunks:
  data.extend(struct.pack('<BHI',shade,len(xyz),len(tri))+xyz.tobytes()+tri.tobytes())
 print('SHAPE',k,report[k]['faces'],report[k]['extent'],flush=True)
(home/'models.json').write_text(json.dumps(report,indent=2))
(home/'products.bin.gz').write_bytes(gzip.compress(data,compresslevel=9,mtime=0))
