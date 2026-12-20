"""Independent read-back checks on the PHS coordination sample. Run with normal Python assertions."""
from pathlib import Path
import sys, csv, json, math, warnings, datetime
import numpy as np
import ifcopenshell as ifc
import ifcopenshell.geom as geom
import ifcopenshell.validate as validator
import ifcopenshell.util.element as element
import ifcopenshell.util.placement as placement
import openpyxl, ezdxf, pymupdf

if not __debug__:
    raise RuntimeError("Enable Python assertions")
directory = Path(sys.argv[1])
def file(ext):
    return directory / ("project." + ext)
def read(ext):
    return json.loads(file(ext).read_text(encoding="utf-8"))
def check(label, details):
    results.append({"test":label, "result":"Passed", "evidence":details})
    print("PASS", label, details)
results = []
d, report = read("phs.json"), read("review.json")
with warnings.catch_warnings(record=True) as messages:
    book = openpyxl.load_workbook(file("xlsx"), data_only=False)
assert book.sheetnames == ["Parts list","Consolidated","Review"]
sheet = list(book.worksheets[0].values)
def cell(x):
    return "" if x is None else str(x)
with file("csv").open(encoding="utf-8-sig",newline="") as stream:
    assert list(csv.reader(stream)) == [[cell(x) for x in row] for row in sheet]
rows = {r[6]:r for r in sheet[1:]}
assert rows and len(rows) == len(sheet)-1 == len(report["items"])
assert sum(row[13] for row in rows.values()) == sum(row[4] for row in list(book["Consolidated"].values)[1:-1])
assert all(r[3]==d["tag"] and r[4]==d["drawing"] and r[5]==d["revision"] and r[14]=="No." for r in rows.values())
for item in report["items"]:
    r = rows[item["item"]]
    assert (item["number"],item["quantity"],item["modelCount"],item["material"]) == (r[7],r[13],r[12],cell(r[9]))
    assert ", ".join(item["references"]) == cell(r[11])
check("Excel, CSV and review report", f"{len(rows)} rows, {len(sheet[0])} columns, counts and references reconcile")
fields_to_check = ["CatalogueGrade","MaterialScope","MaterialSource","MaterialReview","SpringRate_N_per_mm","SpringRateSource"]
for item in report["items"]:
    ref = item.get("reference",{})
    r = rows[item["item"]]
    assert tuple(cell(v) for v in r[28:34]) == tuple(cell(ref.get(k)) for k in ["grade","scope","source","note","rate"]) + (("PHS 2020 p. "+str(ref["ratePage"])) if "rate" in ref else "",)
if d["tag"] in {"PH-001","QA-VS-1812"}:
    # Independent sample expectations from PHS 2020 pp. 9, 10, 13, 121, 124 and 131.
    parts={r[7]: r for r in rows.values()}
    for code,scope in [("RA2M16","Hanger rod"),("PA2-100-2","Clamp plate")]:
        assert parts[code][28:31] == ("IS 2062 E250 Gr BR",scope,"PHS 2020 p. 121")
    assert len([r for r in rows.values() if r[28]]) == 2 and not any(r[9] for r in rows.values())
    assert "Gr A" in parts["Structural steel"][31] and "BR" in parts["Structural steel"][31]
    assert "client" in parts["Pipe OD 114.3"][31] and "vendor" in parts["VS2-17-A"][31]
    rate,source=parts["VS2-17-A"][32:34]
    assert rate == (7117-3953)/70 == round(4.61*9.80665,1) and source=="PHS 2020 p. 10"
    assert d["s"]["unit"]=="kN" and d["s"]["direction"]=="Up"
    hot = float(d["s"]["load"])*1000
    delta = rate*float(d["s"]["move"])
    assert hot + delta == 5678 and delta*100/hot == 13.56
    if d.get("source"):
        assert d["source"]["book"]=="B" and d["source"]["page"]==10 and not d["source"]["note"]
        assert "5,678 N cold load" in d["source"]["details"][2]
    check("PHS catalogue reconciliation","Two scoped BR options, three pending material decisions, no project grades assigned. VS2-17-A 45.2 N/mm, 5678 N cold, 13.56% variation.")
survey = read("esri.json") if report["survey"].startswith("UTM") else None
baseline = {}
for schema in ["IFC4","IFC4X3_ADD2"]:
    path = str(file(schema+".ifc"))
    m = ifc.open(path)
    assert m.schema_identifier == schema
    errors = validator.json_logger()
    validator.validate(path,errors,express_rules=True)
    assert not errors.statements, [x["message"][:500] for x in errors.statements[:3]]
    ids = [e.GlobalId for e in m.by_type("IfcRoot")]
    assert len(ids) == len(set(ids)) and all(len(x)==22 for x in ids)
    check(schema+" schema and EXPRESS rules",f"0 errors, {len(ids)} distinct GlobalIds")
    project, = m.by_type("IfcProject")
    mm, = [u for u in project.UnitsInContext.Units if u.UnitType=="LENGTHUNIT"]
    assert mm.Name == "METRE" and mm.Prefix == "MILLI"
    assembly, = m.by_type("IfcElementAssembly")
    assert assembly.Tag == d["tag"] and project.Name == d["title"]
    assert assembly.ContainedInStructure[0].RelatingStructure.is_a("IfcBuildingStorey")
    fields = element.get_psets(assembly)["PHS_Drawing"]
    for prop, attr in [("Drawing","drawing"),("Revision","revision"),("PreparedBy","drawn"),("CheckedBy","checked"),("ApprovalPerson","approver"),("IssueDate","issue"),("System","system"),("Owner","company")]:
        assert fields[prop] == d.get(attr,"")
    members = assembly.IsDecomposedBy[0].RelatedObjects
    assert len(members) == len(m.by_type("IfcElement"))-1
    modeled = {ref:n for n,row in rows.items() if row[25]=="Model" for ref in row[11].split(", ")}
    assert len(modeled)==len(members)==sum(r[12] for r in rows.values())
    assert all(r[12]==r[13] for r in rows.values() if r[25]=="Model")
    assert set(modeled)=={p.Tag for p in members}
    if survey:
        mapop, = m.by_type("IfcMapConversion")
        assert mapop.TargetCRS.Name=="EPSG:"+str(d["wkid"]) and mapop.Scale==.001
        assert survey["spatialReference"]["wkid"]==d["wkid"] and survey["hasZ"]
        assert mapop.TargetCRS.VerticalDatum==d["datum"] and mapop.TargetCRS.MapUnit.Name=="METRE"
        assert (mapop.Eastings,mapop.Northings,mapop.OrthogonalHeight)==(d["east"],d["north"],d["elevation"])
        a = math.radians(float(d["orientation"]))
        assert np.allclose([mapop.XAxisAbscissa,mapop.XAxisOrdinate],[math.cos(a),math.sin(a)],atol=1e-8,rtol=0)
        points = {f["attributes"]["GlobalIdIFC"]:f for f in survey["features"]}
        assert len(points)==len(members)
    else:
        assert not m.by_type("IfcMapConversion")
    seen = {}
    for p in members:
        data = element.get_psets(p)["PHS_Part"]
        n = modeled[p.Tag]
        row = rows[n]
        assert data["Item"]==n and data["Reference"]==p.Tag and data["PartNumber"]==row[7]==p.Name
        assert data["Description"]==row[8] and data["Grade"]==cell(row[9])
        assert data["ModelCount"]==row[12] and data["ListedQuantity"]==row[13] and data["Unit"]==row[14]
        for k,v in zip(fields_to_check,row[28:34]):
            assert cell(data.get(k))==cell(v), (p.Name,k,data.get(k),v)
            if survey:
                assert cell(points[p.GlobalId]["attributes"][k])==cell(v)
        if not row[9]:
            assert element.get_material(p) is None
        if row[9]:
            assert element.get_material(p).Name==row[9]
        dims = np.array([data[k+"_mm"] for k in ["Width","Height","Depth"]])
        assert np.allclose(dims,[float(s) for s in row[10].split(" × ")],atol=.0051,rtol=0)
        shape = geom.create_shape(geom.settings(),p)
        xyz = np.array(shape.geometry.verts).reshape(-1,3)*1000
        assert np.isfinite(xyz).all() and len(shape.geometry.faces)>0
        # Round profiles are tessellated, so allow 1 mm mesh deflection.
        assert np.allclose(np.ptp(xyz,axis=0),dims[[0,2,1]],atol=1,rtol=0), p.Tag
        loc = placement.get_local_placement(p.ObjectPlacement)
        assert np.isfinite(loc).all() and np.isclose(np.linalg.det(loc[:3,:3]),1)
        seen[p.Tag]=(p.GlobalId,list(dims),loc.tolist())
        if survey:
            point=points[p.GlobalId]
            assert point["attributes"]["Item"] == n and point["attributes"]["PartNo"]==row[7]
            x,y,z = loc[:3,3]*.001
            t = [d["east"]+math.cos(a)*x-math.sin(a)*y,d["north"]+math.sin(a)*x+math.cos(a)*y,d["elevation"]+z]
            assert np.allclose(t,[point["geometry"][k] for k in "xyz"],rtol=0,atol=1e-6)
    if baseline:
        assert baseline == seen
    baseline = seen
    check(schema+" geometry and schedule", f"{len(members)} solids, placements, model quantities, part numbers and mm dimensions reconciled")
check("IFC format parity","Same occurrence IDs, dimensions and placements across schemas")
if survey:
    check("Georeferencing", "Synthetic grid transform agrees with every Esri point. Survey accuracy excluded.")
pdf = pymupdf.open(file("pdf"))
assert len(pdf)>=2
for n,page in enumerate(pdf,1):
    assert abs(page.rect.width*25.4/72-297)<.2 and abs(page.rect.height*25.4/72-210)<.2
    text=page.get_text()
    assert all(t in text for t in [d["tag"],d["drawing"],d["revision"],"NOT FOR FABRICATION","Approval person","Sheet "+str(n)+" / "+str(len(pdf))])
assert all(t in pdf[0].get_text() for t in ["ELEVATION","SIDE","PLAN"])
parts_text=" ".join(p.get_text() for p in pdf if "PARTS LIST" in p.get_text())
assert all(r[7] in parts_text and r[8] in parts_text and r[10] in parts_text for r in rows.values())
assert all(cell(r[28]) in parts_text and cell(r[29]) in parts_text and (not r[32] or cell(r[32])+" N/mm" in parts_text) for r in rows.values())
check("PDF control and parts list",f"{len(pdf)} A4 pages, view labels, sheets, review marking and part dimensions")
for ext in ["dxf","model.dxf"]:
    doc=ezdxf.readfile(file(ext))
    audit=doc.audit()
    assert doc.units == 4 and not audit.errors
    tags=[t.dxf.text for t in doc.modelspace().query('TEXT[layer=="ITEMS"]')]
    assert sorted(tags) == sorted("["+str(n)+"] "+r[7] for n,r in rows.items() for _ in range(r[12]))
    if ext=="dxf":
        frame=" ".join(t.dxf.text for t in doc.modelspace().query('TEXT[layer=="FRAME"]'))
        assert all(cell(r[28]) in frame and (not r[32] or cell(r[32])+" N/mm" in frame) for r in rows.values())
    check(ext, f"{len(tags)} callouts, mm units, 0 DXF audit errors, {len(audit.fixes)} reader fixes")
proof = {"sample":d["tag"],"timestamp":datetime.datetime.now(datetime.timezone.utc).isoformat(),"tools":{"IfcOpenShell":ifc.version,"ezdxf":ezdxf.__version__,"openpyxl":openpyxl.__version__,"PyMuPDF":pymupdf.VersionBind},"file_checks":results,"reader_notes":[str(w.message) for w in messages],"review":report,"release":"Hold for independent review"}
(directory/"validation.json").write_text(json.dumps(proof,indent=2,ensure_ascii=False),encoding="utf-8")

