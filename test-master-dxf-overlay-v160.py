#!/usr/bin/env python3
"""Audit the real generated v160 Field Package ZIP and Master DXF merge."""
import glob, json, os, re, sys, zipfile, tempfile
import ezdxf
from collections import Counter

zip_path = sys.argv[1] if len(sys.argv) > 1 else sorted(glob.glob('/mnt/data/terravex_v160_work/test-output/TERRAVEX-v143-field-package-runtime-test-*.zip'))[-1]
assert os.path.isfile(zip_path), f"ZIP not found: {zip_path}"
with zipfile.ZipFile(zip_path) as zf:
    bad = zf.testzip()
    assert bad is None, f"ZIP CRC failed: {bad}"
    names = zf.namelist()
    assert len(names) == len(set(names)), 'Duplicate ZIP paths detected'
    master_name = next(n for n in names if n.endswith('/01-CAD/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf'))
    overlay_name = next(n for n in names if n.endswith('/06-FIELD-EXECUTION/08-LIVE-ENGINEERING-MODEL-OVERLAY-R12-METRES.dxf'))
    sync_name = next(n for n in names if n.endswith('/06-FIELD-EXECUTION/09-LIVE-ENGINEERING-MODEL-SYNC-v160.json'))
    master_bytes, overlay_bytes = zf.read(master_name), zf.read(overlay_name)
    sync = json.loads(zf.read(sync_name))
    dxf_blobs = {n: zf.read(n) for n in names if n.lower().endswith('.dxf')}

master = master_bytes.decode('utf-8')
overlay = overlay_bytes.decode('utf-8')
assert sync['drawingEligible'] is True, 'Live sync drawing not eligible'
assert sync['modelRevision'] == sync['viewRevision'], 'Model/view revision mismatch in package'
assert sync['stats']['lineCount'] == 44, f"Unexpected overlay line count: {sync['stats']['lineCount']}"
assert sync['stats']['monitorSegmentsApplied'] == 44, '3D monitor did not receive every eligible overlay segment'
assert '$INSUNITS\n70\n6' in master and '$INSUNITS\n70\n6' in overlay, 'DXF metre units not declared'
assert re.search(r'(?m)^8\nM3D_TVX_MODEL_GRID_REF$', master), 'Master DXF lacks merged grid reference layer'
assert re.search(r'(?m)^8\nM3D_TVX_SYNC_NOTES$', master), 'Master DXF lacks merged sync note layer'
master_grid_lines = len(re.findall(r'(?m)^0\nLINE\n8\nM3D_TVX_MODEL_GRID_REF\n', master))
master_sync_texts = len(re.findall(r'(?m)^0\nTEXT\n8\nM3D_TVX_SYNC_NOTES\n', master))
overlay_lines = len(re.findall(r'(?m)^0\nLINE\n8\nTVX_MODEL_GRID_REF\n', overlay))
overlay_texts = len(re.findall(r'(?m)^0\nTEXT\n8\nTVX_SYNC_NOTES\n', overlay))
assert master_grid_lines == 44, f'Master DXF grid line count mismatch: {master_grid_lines}'
assert master_sync_texts == 11, f'Master DXF sync annotation count mismatch: {master_sync_texts}'
assert overlay_lines == 44 and overlay_texts == 11, 'Standalone overlay content is incomplete'

with tempfile.TemporaryDirectory() as td:
    results = {}
    dxf_names = list(dxf_blobs.keys())
    for idx, member in enumerate(dxf_names):
        path = os.path.join(td, f'{idx:03d}.dxf')
        with open(path, 'wb') as f: f.write(dxf_blobs[member])
        doc = ezdxf.readfile(path)
        auditor = doc.audit()
        msp = doc.modelspace()
        line_count = sum(1 for e in msp if e.dxftype() == 'LINE')
        text_count = sum(1 for e in msp if e.dxftype() == 'TEXT')
        if auditor.errors or auditor.fixes:
            raise AssertionError(f'{member}: DXF parser audit errors={len(auditor.errors)} repairs={len(auditor.fixes)}')
        u = doc.header.get('$INSUNITS')
        assert u in (4,6), f'{member}: units must be declared as mm(4) or metres(6), got {u}'
        if member == master_name:
            results['master'] = {'lines': line_count, 'texts': text_count, 'auditErrors': len(auditor.errors), 'auditFixes': len(auditor.fixes), 'insunits': u}
        if member == overlay_name:
            results['overlay'] = {'lines': line_count, 'texts': text_count, 'auditErrors': len(auditor.errors), 'auditFixes': len(auditor.fixes), 'insunits': u}
    assert len(dxf_names) >= 20, f'Expected 20+ DXF outputs, found {len(dxf_names)}'

print(json.dumps({
    'test': 'TERRAVEX v160 Master DXF overlay package audit',
    'result': 'PASS',
    'zip': os.path.basename(zip_path),
    'zipEntries': len(names),
    'dxfFilesAudited': len(dxf_names),
    'zipCrc': 'PASS',
    'syncRevision': sync['modelRevision'],
    'monitorSegmentsApplied': sync['stats']['monitorSegmentsApplied'],
    'masterMergedGridLines': master_grid_lines,
    'masterSyncTexts': master_sync_texts,
    'standaloneOverlayLines': overlay_lines,
    'standaloneOverlayTexts': overlay_texts,
    'parserAudit': results
}, indent=2))
