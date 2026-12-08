#!/usr/bin/env python3
"""Static app preservation and service-worker shell audit for v160."""
import json, os, re, sys, zipfile
baseline_zip = sys.argv[1] if len(sys.argv)>1 else '/mnt/data/fantastic-tribble-main (25).zip'
app_root = sys.argv[2] if len(sys.argv)>2 else '/mnt/data/terravex_v160_work/base/fantastic-tribble-main'
with zipfile.ZipFile(baseline_zip) as z:
    idx_name = next(n for n in z.namelist() if n.endswith('/index.html'))
    baseline_html=z.read(idx_name).decode('utf-8')
with open(os.path.join(app_root,'index.html'),encoding='utf-8') as f: current_html=f.read()
with open(os.path.join(app_root,'sw.js'),encoding='utf-8') as f: sw=f.read()
def ids(html): return re.findall(r'\bid\s*=\s*(["\'])(.*?)\1',html,re.I)
a=[v for _,v in ids(baseline_html)]; b=[v for _,v in ids(current_html)]
assert len(a)==2095, f'Unexpected baseline element ID count {len(a)}'
assert b==a, f'Existing HTML element IDs/order changed: baseline {len(a)}, patched {len(b)}'
m=re.search(r'REQUIRED_SHELL\s*=\s*\[(.*?)\];',sw,re.S)
assert m, 'REQUIRED_SHELL not found'
shell=[x.removeprefix('./') for x in re.findall(r'["\']([^"\']+)["\']',m.group(1))]
missing=[p for p in shell if not os.path.isfile(os.path.join(app_root,p))]
assert not missing, 'Required service worker assets are missing: '+', '.join(missing)
assert len(shell)==len(set(shell)), 'Duplicate required shell paths'
assert 'terravex-apex-shell-v160-0-0-live-engineering-model-sync' in sw
assert 'engineering-live-model-sync-v160.js?v=160.0.0' in current_html
assert 'engineering-output-command-center-v143.js?v=160.0.0' in current_html
assert 'engineering-live-model-sync-v160.js' in shell
assert 'engineering-field-construction-sheets-v158.js' in shell
assert current_html.count('id="engThreeModelStage"')==1, 'Existing live 3D stage must not be duplicated'
assert current_html.count('id="page-engineering"')==1, 'Existing Engineering Workspace must not be duplicated'
print(json.dumps({'test':'TERRAVEX v160 source preservation','result':'PASS','baseline':os.path.basename(baseline_zip),'existingStaticElementIds':len(a),'elementIdSequenceUnchanged':True,'requiredServiceWorkerAssets':len(shell),'missingShellAssets':len(missing),'newSyncModulePrecached':True,'fieldSheetDependencyPrecached':True,'live3dStageCount':1,'engineeringPageCount':1,'cacheRelease':'v160.0.0'},indent=2))
