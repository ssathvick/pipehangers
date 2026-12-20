"""Build the isolated workbook contact layer in Blender 5.3.
Run with --factory-startup --disable-autoexec --python-exit-code 1 --python
demo_seats.py -- <catalogue_blender output> <path to phs_clamps_horizontal.blend>
<new directory for the four editable demonstration copies>. No order data.
"""
from pathlib import Path
import bpy, csv, hashlib, json, math, sys
import numpy as np

src, hardware, out = (Path(p).resolve() for p in sys.argv[sys.argv.index('--')+1:])
assert src != out
out.mkdir(parents=True, exist_ok=True)
here = Path(__file__).resolve().parent
site = here.parent.parent
def read(path):
    return json.loads(path.read_text(encoding='utf-8'))
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
assert digest(hardware) == read(here/'library.json')['BOLT']['sha256']
refs = read(here/'review.json')['sources']
assert digest(site/'public/catalogues/pipeclamps-ancillaries-load-group.pdf') == refs['PIPECLAMPS ANCILLARIES LOAD GROUP.pdf']
assert digest(site/'public/catalogues/complete.pdf') == refs['Catalogue_phspl_new_2020.pdf']
catalogue = {r[1]: r for r in csv.reader((here/'contacts.csv').open())}
cases = read(site/'src/geometryCases.json')
assets = read(site/'src/trainingAssets.json')
names = read(src/'mesh-index.json')
result = {}

def points(obj):
    return np.array([tuple(obj.matrix_world @ v.co) for v in obj.data.vertices])
def gap(obj, radius, cross, dz=0):
    # Minimise over projected triangle edges, including the diagonals.
    v = points(obj)[:,[0,cross]]
    v[:,1] += dz
    tri = np.array([tuple(f.vertices) for f in obj.data.loop_triangles])
    a = v[tri]
    d = np.roll(a,-1,axis=1)-a
    t = np.clip(-np.sum(a*d,axis=2) / np.maximum(np.sum(d*d,axis=2),1e-24),0,1)
    return np.linalg.norm(a+t[:,:,None]*d,axis=2).min()-radius

def liner(obj, radius, bore, cross):
    # Copy each original half's inner faces to the *outside* of the liner.
    # Keep the clip width, end planes and split. The inside follows a tangent
    # polygon so that no chord cuts the simulated cylinder.
    verts = points(obj)
    assert verts.shape == (260,3)
    coords = verts.reshape(65,4,3)
    assert np.allclose(coords[:,[0,3],3-cross],coords[:,[1,2],3-cross])
    coords[:,1] = coords[:,0]
    coords[:,2] = coords[:,3]
    for end in (0,3):
        assert np.allclose(np.linalg.norm(coords[:,end,[0,cross]],axis=1),bore/2/math.cos(math.pi/128))
        for axis in (0,cross):
            coords[:,end,axis] *= 2*radius/bore
    item = obj.copy()
    item.data = obj.data.copy()
    item.name = 'Demo liner | ' + obj.name
    item['purpose'] = 'Simulation only. No PHS part, rating or weld.'
    item.data.vertices.foreach_set('co',verts.astype('f').ravel())
    item.data.update()
    item.data.materials.clear()
    item.data.materials.append(mat)
    scene.collection.objects.link(item)
    return item

for code,key,halves in [('PA7','PA7-250-0-400',[0,12]),('PA8','PA8-100',[]),
                        ('PA20','PA20-100',[2,7]),('PCL','PCL-100',[3,8,13,18])]:
    bpy.ops.wm.open_mainfile(filepath=str(src/f'PHS-{code}.blend'),load_ui=False,use_scripts=False)
    scene = bpy.context.scene
    scene['scope'] = 'Workbook simulation only. Do not manufacture, order or rate from this model.'
    row = catalogue[key]
    radius = float(row[4])/2
    cross = 1 if code=='PA7' else 2
    base = assets[code]
    assert base['od']==2*radius and base['lag']==0
    objs = [scene.objects[n] for n in names[code]['basis']+names[code]['detail']]
    records = [c['id'] for c in cases if c['family']==code]
    scene['cases'] = ', '.join(records)
    scene['reference'] = f'{key} / PHS clamps PDF page {row[2]}'
    inserts, moves, touches = [], [], []
    if halves:
        bore = float(row[7 if code=='PA7' else 8])
        mat = bpy.data.materials.new('Teal | simulated liner')
        mat.diffuse_color = (.018,.475,.375,1)
        for index in halves:
            obj = liner(objs[index],radius,bore,cross)
            touches.append(obj)
            inserts.append(dict(part=index,vertices=points(obj).ravel().tolist()))
        scene['fit'] = 'Teal split liners on the original openings. No pipe lugs, no welds.'
    else:
        # PA8 is the grip U-bolt. Rigidly translate the crown, legs and
        # thread detail together. Tighten the plate from below with both
        # nuts and the washer on each threaded leg, preserving pitch.
        assert names[code]['detail']==['Grip washer','Grip washer.001','Thread','Thread.001','U-bolt backing plate']
        opening,pitch,length,thread,dia = map(float,row[5:10])
        assert pitch-dia==opening and math.isclose(points(objs[0])[:,0].max(),(pitch+dia)/2)
        low,high = 0,(opening/2-radius)*1.1
        for i in range(40):
            mid = (low+high)/2
            if gap(objs[0],radius,cross,-mid)>0: low=mid
            else: high=mid
        moves = [-low]*len(objs)
        for stack in [[9,5,2,1],[9,6,4,3]]:
            z = -radius
            for index in stack:
                v = points(objs[index])[:,2]
                moves[index] = float(z-v.max())
                z += v.min()-v.max()
                if index!=9:
                    assert z>=-length-low and v.max()+moves[index]<=-length-low+thread
        for obj,dz in zip(objs,moves):
            obj.location.z += dz
        touches = [objs[0],objs[9]]
        scene['fit'] = 'Crown and backing plate seated. Hardware placement illustrative only.'
    bpy.context.view_layer.update()
    v = np.vstack([points(o) for o in objs+touches])
    assert np.allclose(np.ptp(v,axis=0),np.array(base['max'])-base['min'])
    shift = float(v[:,2].max()-base['max'][2])
    for obj in touches:
        assert abs(gap(obj,radius,cross))<.00002, obj.name
    assert all(gap(o,radius,cross)>-.00002 for o in objs)
    result[code] = dict(cases=records, count=len(objs), shiftZ=shift, moves=moves, inserts=inserts)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/f'DEMO-{code}.blend'),compress=True)
    print(code,records,'contacts',len(touches),'shift',shift)
assert sum(len(r['cases']) for r in result.values())==17
(here/'demo-seats.json').write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8')
