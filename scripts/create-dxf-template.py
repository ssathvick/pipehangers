"""Rebuild the static DXF drawing structure. Requires ezdxf 1.4.5."""
import io, json, re
from pathlib import Path
import ezdxf
doc=ezdxf.new("R2000",units=4)
doc.set_modelspace_vport(6352,(6350,6351))
doc.layers.new("PHS_PLACEHOLDER")
assert doc.modelspace().block_record_handle=="17" and doc.layers.get("0").dxf.owner=="1"
s=io.StringIO()
doc.write(s)
a=s.getvalue().splitlines()
for i in range(0,len(a),2):
    a[i]=str(int(a[i]))
t="\n".join(a)
t=re.sub(r"9\n\$(FINGERPRINTGUID|VERSIONGUID)\n2\n[^\n]+\n","",t)
t=re.sub(r"1\.4\.5 @ [^\n]+","ezdxf 1.4.5",t)
t=re.sub(r"(\$HANDSEED\n5\n)\w+",r"\g<1>@next",t)
t=re.sub(r"(\$EXTMIN\n)10\n.*?\n20\n.*?\n30\n.*?\n",r"\g<1>10\n@minx\n20\n@miny\n30\n0\n",t)
t=re.sub(r"(\$EXTMAX\n)10\n.*?\n20\n.*?\n30\n.*?\n",r"\g<1>10\n@maxx\n20\n@maxy\n30\n0\n",t)
t=t.replace("6350.0","@cx").replace("6351.0","@cy").replace("6352.0","@size")
pre,post=t.split("\nENTITIES\n")
layer_start=pre.rindex("\n0\nLAYER\n")
layer_end=pre.index("\n0\nENDTAB\n",layer_start)
layer=pre[layer_start+1:layer_end].split("\n")
assert layer[3]=="30"
layer[3]="@handle"
pre=pre[:layer_start].replace("AcDbSymbolTable\n70\n3\n0\nLAYER","AcDbSymbolTable\n70\n@count\n0\nLAYER")
assert pre.count("@count")==1
def lines(text):
    return text.split("\n")
data=dict(head=lines(pre),layer=layer,tables=lines(t.split("\nENTITIES\n")[0][layer_end+1:]+"\nENTITIES"),tail=lines(post))
Path("src/dxf-template.json").write_text(json.dumps(data,separators=(",",":"))+"\n",encoding="ascii")

