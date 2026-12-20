"""Use Blender in background with --factory-startup --disable-autoexec.
Pass a local folder of the original PHS component files after --.
The output is used only by the isolated catalogue simulation.
"""
import bpy, gzip, hashlib, json, struct, sys
import numpy as np
from pathlib import Path
folder=Path(sys.argv[sys.argv.index('--')+1])
out=Path(__file__).resolve().parent
sources={
 'UA1':('ua1_lug','UA1M12'),'UA2':('UA2_beam_welding','UA2M12'),
 'UA3':('ua3_beam_welding_attachment','UA3M12'),'UA4':('ua4_inverted_beam_attachment','UA4M12'),
 'UA5':('ua5_ceiling_plate','UA5M12'),'RA1':('RA1_eyerod','RA1M12'),
 'RA2':('RA2_hanger_rod','RA2M12_70'),'RA4':('RA4_5_6_lock_full_washer','RA4M12'),
 'RA7':('RA7_rod_coupling','RA7M12'),'RA8':('RA8_turnbuckle','RA8M12'),
 'RA8-PIPE':('RA8B_pipe_turnbuckle','RA8BM48'),'RA8-PROFILE':('RA8D_profiled_turnbuckle','RA8DM12'),
 'RA9':('RA9_10_spherical_washer','RA9M12'),'RA13':('RA13_clevis','RA13M12')}
data=bytearray(b'PHSFIT1')
data.append(len(sources))
meta={}
for code,(file,obj) in sources.items():
 path=folder/(file+'.blend')
 bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
 graph=bpy.context.evaluated_depsgraph_get()
 o=bpy.data.objects[obj].evaluated_get(graph)
 mesh=bpy.data.meshes.new_from_object(o,depsgraph=graph)
 mesh.transform(o.matrix_world)
 if o.matrix_world.to_3x3().determinant()<0:mesh.flip_normals()
 mesh.calc_loop_triangles()
 item=bpy.data.objects.new('Tour export',mesh)
 bpy.context.scene.collection.objects.link(item)
 if len(mesh.loop_triangles)>11000:
  mod=item.modifiers.new('Preview','DECIMATE')
  mod.ratio=11000/len(mesh.loop_triangles)
 bpy.context.view_layer.update()
 m=item.evaluated_get(graph).to_mesh()
 m.calc_loop_triangles()
 v=np.array([tuple(a.co) for a in m.vertices])
 t=np.array([tuple(a.vertices) for a in m.loop_triangles])
 span=np.ptp(v,axis=0)
 assert min(span)>1e-6 and len(v)<65535
 xyz=np.rint(((v-v.min(axis=0))/span-.5)*64000).astype('<i2')
 a,b,c=xyz[t].astype('int64').transpose(1,0,2)
 t=t[np.any(np.cross(b-a,c-a)!=0,axis=1)].astype('<u2')
 assert len(t)>0
 data.append(len(code))
 data.extend(code.encode('ascii')+struct.pack('<HI',len(v),len(t))+xyz.tobytes()+t.tobytes())
 meta[code]={'file':path.name,'object':obj,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'faces':len(t),'bounds':span.tolist()}
 print('FIT',code,len(t),flush=True)
(out/'tour.bin.gz').write_bytes(gzip.compress(data,mtime=0))
(out/'tour-parts.json').write_text(json.dumps(meta,indent=2)+'\n',encoding='utf8')
