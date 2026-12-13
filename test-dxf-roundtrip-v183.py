#!/usr/bin/env python3
"""Parse, audit, save and reopen generated v172/v183 AC1015 DXF fixtures."""
from pathlib import Path
import sys
import ezdxf

folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent / 'out-v183'
files = sorted(folder.glob('*.dxf'))
if not files:
    raise SystemExit(f'No DXF fixtures found in {folder}; run generate-dxf-fixtures-v183.cjs first.')
failures = []
total_entities = total_dims = total_faces = 0
for path in files:
    try:
        doc = ezdxf.readfile(path)
        if doc.dxfversion != 'AC1015':
            raise AssertionError(f'Expected AC1015/R2000, got {doc.dxfversion}')
        if doc.header.get('$INSUNITS') != 4:
            raise AssertionError(f'Expected INSUNITS=4 (mm), got {doc.header.get("$INSUNITS")}')
        audit = doc.audit()
        if audit.errors:
            raise AssertionError(f'DXF audit errors: {len(audit.errors)}; first={audit.errors[0]}')
        entities = list(doc.modelspace())
        if not entities:
            raise AssertionError('Empty modelspace')
        rt = path.with_name(path.stem + '.roundtrip.dxf')
        doc.saveas(rt)
        reopened = ezdxf.readfile(rt)
        if reopened.dxfversion != 'AC1015' or reopened.header.get('$INSUNITS') != 4:
            raise AssertionError('DXF header did not survive save/reopen')
        ents2 = list(reopened.modelspace())
        if not ents2:
            raise AssertionError('Modelspace empty after save/reopen')
        total_entities += len(ents2)
        total_dims += sum(e.dxftype() == 'DIMENSION' for e in ents2)
        total_faces += sum(e.dxftype() == '3DFACE' for e in ents2)
        rt.unlink(missing_ok=True)
    except Exception as exc:
        failures.append((path.name, str(exc)))
for name, err in failures:
    print(f'FAIL {name}: {err}', file=sys.stderr)
if failures:
    raise SystemExit(1)
print(f'PASS DXF_FILES={len(files)} ENTITIES={total_entities} DIMENSIONS={total_dims} 3DFACE={total_faces}')
print('RESULT: all R2000/mm DXF files parsed, audited, saved and reopened.')
