"""Package the two first-party binaries and source only. Run after both build targets."""
from pathlib import Path
import hashlib
import zipfile

root = Path(__file__).resolve().parent
files = {
    'source/geometry/frame-mounts.json':root/'geometry/frame-mounts.json',
    'README.md':root/'README.md',
    'Framework/PHS.PlantLink.dll':root/'out/PHS.PlantLink.dll',
    'PHSPlantLink.bundle/PackageContents.xml':root/'out/PHSPlantLink.bundle/PackageContents.xml',
    'PHSPlantLink.bundle/Contents/PHS.Plant3D.dll':root/'out/PHSPlantLink.bundle/Contents/PHS.Plant3D.dll'
}
for rel in ['build.ps1','package.py','geometry/demo.gz','geometry/contact_rows.py','geometry/verified.csv','geometry/review.json','geometry/contacts.csv','geometry/bases.csv','geometry/contacts.json','geometry/families.mjs','geometry/families.json','geometry/library.json','geometry/library.bin.gz','geometry/coverage.csv','geometry/coverage.py','geometry/preview.json','preview/index.html','preview/view.js','preview/build.mjs','geometry/extract.py','geometry/meshes.py','geometry/demo_fittings.py','geometry/tour_parts.py','geometry/tour_index.py','geometry/tour-parts.json','geometry/catalogue-art.bin.gz','geometry/catalogue_blender.py','geometry/demo_seats.py','geometry/demo-seats.json','geometry/family-art.bin.gz','geometry/family-art.json','geometry/family_blender.py','geometry/tour.bin.gz','geometry/tour.json','geometry/models.json','geometry/products.bin.gz','geometry/demo-sizes.csv','geometry/clamps.csv','geometry/catalogue.json','simulations/Simulate.csproj','browser/PHS.Demo.csproj','browser/DemoBridge.cs','browser/package.ps1','Plant3D/PHS.Plant3D.csproj','Plant3D/PackageContents.xml']:
    files['source/'+rel] = root/rel
for folder in ['Shared','Adapters','E3D','Smart3D','Plant3D','tests','simulations']:
    for file in sorted((root/folder).glob('*.cs')):
        files['source/'+file.relative_to(root).as_posix()] = file
preview = root.parent/'public/PHS-Geometry.html'
if not preview.exists():preview = root.parent/'PHS-Geometry.html'
files['PHS-Geometry.html']=preview
target = root.parent/'public/PHS-Plant-Link.zip'
if not target.parent.is_dir():
    target = root/'out/PHS-Plant-Link.zip'
manifest = []
with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as archive:
    for name,file in files.items():
        data = file.read_bytes()
        archive.writestr(name, data)
        manifest.append(hashlib.sha256(data).hexdigest()+'  '+name)
    archive.writestr('SHA256SUMS.txt','\n'.join(manifest)+'\n')
print(target.name, target.stat().st_size, hashlib.sha256(target.read_bytes()).hexdigest())
