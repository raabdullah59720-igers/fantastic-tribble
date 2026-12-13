#!/usr/bin/env python3
"""Parse and audit v172 generated R2000 DXF fixtures with ezdxf 1.4.x."""
from pathlib import Path
import sys
import ezdxf

base = Path(__file__).resolve().parent
folders = [base / 'out', base / 'out-hold']
files = [p for folder in folders for p in folder.glob('*.dxf')]
if not files:
    raise SystemExit('No generated DXF fixtures found. Run test-architectural-geometry-master-v172.cjs first.')
failures = []
summary = []
for path in files:
    try:
        doc = ezdxf.readfile(path)
        if doc.dxfversion != 'AC1015':
            raise AssertionError(f'Expected AC1015 / R2000, got {doc.dxfversion}')
        if doc.header.get('$INSUNITS') != 4:
            raise AssertionError(f'Expected $INSUNITS=4 millimetres, got {doc.header.get("$INSUNITS")}')
        audit = doc.audit()
        if audit.errors:
            raise AssertionError(f'ezdxf audit returned {len(audit.errors)} errors: {audit.errors[0]}')
        entities = list(doc.modelspace())
        if not entities:
            raise AssertionError('Model space is empty')
        types = {}
        for entity in entities:
            types[entity.dxftype()] = types.get(entity.dxftype(), 0) + 1
        summary.append((path.name, len(entities), types.get('DIMENSION', 0), types.get('3DFACE', 0)))
    except Exception as exc:
        failures.append((path, exc))
for name, count, dims, faces in summary:
    print(f'PASS {name}: entities={count}, dimensions={dims}, 3DFACE={faces}')
for path, exc in failures:
    print(f'FAIL {path}: {exc}', file=sys.stderr)
if failures:
    raise SystemExit(1)
print(f'RESULT {len(summary)}/{len(files)} DXF files parsed, reopened and audited successfully.')
