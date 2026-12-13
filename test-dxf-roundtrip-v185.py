#!/usr/bin/env python3
from pathlib import Path
import sys
import ezdxf
files=[Path(x) for x in sys.argv[1:] if not Path(x).name.endswith('.roundtrip.dxf')]
if not files: raise SystemExit('Usage: test-dxf-roundtrip-v185.py <dxf...>')
entities=dimensions=faces=0
for p in files:
    doc=ezdxf.readfile(p); msp=doc.modelspace(); audit=doc.audit()
    assert doc.dxfversion=='AC1015',(p.name,doc.dxfversion)
    assert doc.header.get('$INSUNITS')==4,(p.name,doc.header.get('$INSUNITS'))
    assert not audit.has_errors,(p.name,audit.errors)
    assert not any(e.dxftype() in {'3DSOLID','BODY','REGION'} for e in msp),p.name
    entities+=len(msp); dimensions+=sum(e.dxftype()=='DIMENSION' for e in msp); faces+=sum(e.dxftype()=='3DFACE' for e in msp)
    rp=p.with_name(p.stem+'.roundtrip.dxf');doc.saveas(rp); reopened=ezdxf.readfile(rp)
    assert reopened.dxfversion=='AC1015' and reopened.header.get('$INSUNITS')==4
    assert len(reopened.modelspace())==len(msp),(p.name,len(msp),len(reopened.modelspace()))
    print(f'PASS {p.name}: entities={len(msp)} dimensions={sum(e.dxftype()=="DIMENSION" for e in msp)} audit=0 reopen=PASS')
print(f'RESULT: {len(files)}/{len(files)} DXF round-trips PASS · entities={entities} · dimensions={dimensions} · 3DFACE={faces}')
