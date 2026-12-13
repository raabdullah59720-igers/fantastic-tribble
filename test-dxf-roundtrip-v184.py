#!/usr/bin/env python3
from pathlib import Path
import sys
import ezdxf

files = [Path(x) for x in sys.argv[1:]]
if len(files) != 2:
    raise SystemExit('Usage: python3 test-dxf-roundtrip-v184.py <adjacency-plan.dxf> <room-3d.dxf>')

for path in files:
    doc = ezdxf.readfile(path)
    msp = doc.modelspace()
    audit = doc.audit()
    assert doc.dxfversion == 'AC1015', (path.name, doc.dxfversion)
    assert doc.header.get('$INSUNITS') == 4, (path.name, doc.header.get('$INSUNITS'))
    assert len(audit.errors) == 0, (path.name, audit.errors)
    if 'adjacency-plan' in path.name:
        dims = [e for e in msp if e.dxftype() == 'DIMENSION']
        assert len(dims) >= 2, f'{path.name}: expected native DIMENSION entities'
        assert any(e.dxftype() == 'LWPOLYLINE' for e in msp)
    if 'room-3d' in path.name:
        faces = [e for e in msp if e.dxftype() == '3DFACE']
        assert len(faces) > 0, f'{path.name}: 3DFACE mesh missing'
        assert not any(e.dxftype() == '3DSOLID' for e in msp)
    roundtrip = path.with_suffix('.roundtrip.dxf')
    doc.saveas(roundtrip)
    reopened = ezdxf.readfile(roundtrip)
    assert reopened.dxfversion == 'AC1015'
    assert reopened.header.get('$INSUNITS') == 4
    assert len(reopened.modelspace()) == len(msp)
    print(f'PASS {path.name}: {len(msp)} entities, DIMENSION={sum(e.dxftype()=="DIMENSION" for e in msp)}, 3DFACE={sum(e.dxftype()=="3DFACE" for e in msp)}, audit=0, reopen=PASS')

print('RESULT: 2/2 v184 DXF files parsed, audited, saved and reopened.')
