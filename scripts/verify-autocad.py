"""Compare native AutoCAD DXFOUT with the web DXF, independent of order/handles."""
from collections import Counter
import json,sys,math
from pathlib import Path
import ezdxf

def verify(path):
    doc=ezdxf.readfile(path)
    assert doc.units==4
    a=doc.audit()
    assert not a.errors and not a.fixes, (path,len(a.errors),len(a.fixes))
    def coords(p):return tuple(p)
    def key(e):
        name=e.dxf.layer.removeprefix("PHS-")
        if e.dxftype()=="LINE":
            return ("LINE",name,coords(e.dxf.start),coords(e.dxf.end))
        assert e.dxftype()=="TEXT",e.dxftype()
        return ("TEXT",name,e.dxf.text,coords(e.dxf.insert),e.dxf.height,e.dxf.rotation)
    return Counter(key(e) for e in doc.modelspace())

expected,actual=map(verify,sys.argv[1:3])
assert expected and expected.total()==actual.total()
def values(k):
    for v in k:
        if isinstance(v,tuple):yield from v
        elif isinstance(v,(int,float)):yield v
def signature(k):return tuple(v for v in k if isinstance(v,str))
remaining=list(actual.elements())
worst=0
for item in expected.elements():
    candidates=[(max(abs(a-b) for a,b in zip(values(item),values(k),strict=True)),i) for i,k in enumerate(remaining) if signature(k)==signature(item)]
    assert candidates,item
    delta,index=min(candidates)
    assert delta<1e-6,(item,remaining[index],delta)
    worst=max(worst,delta)
    remaining.pop(index)
assert not remaining
beam=[k for k in actual if k[:2]==("LINE","beam")]
result=dict(source=Path(sys.argv[1]).name,roundtrip=Path(sys.argv[2]).name,
  units="mm",tolerance=0.000001,maximum_absolute_delta=worst,entities=actual.total(),
  counts=dict(Counter(k[0] for k in actual.elements())),
  beam_longest_line_mm=max(round(math.dist(a,b),6) for _,_,a,b in beam),
  differences=0,checked="Layer (ignoring PHS- prefix), type, endpoints, text, text position, rotation and height, counts. No entity handles or font metrics.")
print(json.dumps(result,indent=2))
Path(sys.argv[2]).with_suffix('.comparison.json').write_text(json.dumps(result,indent=2))

