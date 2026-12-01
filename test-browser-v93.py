from playwright.sync_api import sync_playwright
from pathlib import Path
import json, argparse, shutil, tempfile, os
parser=argparse.ArgumentParser(description='TERRAVEX v93 browser smoke test')
parser.add_argument('--project-root', required=True, help='Path to the already-installed TerraVex repository (v92 must be installed)')
parser.add_argument('--output-dir', default='', help='Optional directory for downloaded smoke-test reports')
args=parser.parse_args()
patch=Path(__file__).resolve().parent
project_root=Path(args.project_root).resolve()
out=Path(args.output_dir).resolve() if args.output_dir else Path(tempfile.mkdtemp(prefix='terravex-v93-qa-'))
out.mkdir(parents=True,exist_ok=True)
v92_js=project_root/'engineering-structural-analysis-engine-v92.js'
v92_css=project_root/'engineering-structural-analysis-engine-v92.css'
v93_js=patch/'engineering-boq-bbs-construction-docs-v93.js'
v93_css=patch/'engineering-boq-bbs-construction-docs-v93.css'
for f in [v92_js,v92_css,v93_js,v93_css]:
 if not f.exists(): raise SystemExit(f'Required QA asset not found: {f}')
res={'consoleErrors':[],'pageErrors':[]}
with sync_playwright() as p:
 launch_args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']
 executable=shutil.which('chromium') or shutil.which('chromium-browser') or shutil.which('google-chrome')
 b=p.chromium.launch(headless=True,executable_path=executable,args=launch_args) if executable else p.chromium.launch(headless=True,args=launch_args)
 page=b.new_page(viewport={'width':1440,'height':1200},accept_downloads=True)
 page.on('console',lambda m:res['consoleErrors'].append(m.text) if m.type=='error' else None)
 page.on('pageerror',lambda e:res['pageErrors'].append(str(e)))
 page.set_content('<!doctype html><html><head><meta charset="utf-8"><style>body{margin:10px;background:#0a1928;color:#e5eef5}</style></head><body><main id="page-aecworkbench" class="active"></main></body></html>')
 page.add_style_tag(path=str(v92_css))
 page.add_style_tag(path=str(v93_css))
 page.add_script_tag(path=str(v92_js))
 page.add_script_tag(path=str(v93_js))
 page.wait_for_selector('#tvxV93DocsPanel',timeout=10000)
 page.wait_for_timeout(300)
 res['http']='set_content + local scripts'
 res['mounted']=page.evaluate("({v92:!!window.TERRAVEX_STRUCTURAL_ANALYSIS_V92,v93:window.TERRAVEX_BOQ_BBS_DOCS_V93?.version,panel:!!document.getElementById('tvxV93DocsPanel'),initialBOQ:document.getElementById('tvxV93BoqCount')?.textContent,initialStatus:document.getElementById('tvxV93BoqStatus')?.textContent,duplicateIds:[...document.querySelectorAll('[id]')].map(x=>x.id).filter((id,i,a)=>a.indexOf(id)!==i)})")
 page.on('dialog',lambda d:d.accept())
 page.locator('#tvxV93Sync').click(); page.wait_for_timeout(200)
 res['synced']=page.evaluate("({rows:document.querySelectorAll('#tvxV93BoqRows tr[data-boq-row]').length,count:document.getElementById('tvxV93BoqCount').textContent,summary:document.getElementById('tvxV93ModelSummary').innerText})")
 # Price the first generated line, leaving section envelope row unpriced.
 page.locator('#tvxV93BoqRows input[data-boq-field="rate"]').nth(0).fill('125')
 page.locator('#tvxV93BoqRows input[data-boq-field="rate"]').nth(0).dispatch_event('change')
 page.wait_for_timeout(100)
 res['boq']=page.evaluate("({total:document.getElementById('tvxV93BoqTotal').textContent,unpriced:document.getElementById('tvxV93BoqUnpriced').textContent,rows:document.getElementById('tvxV93BoqRows').innerText})")
 # Manual BOQ row entry
 page.locator('#tvxV93AddBoq').click(); page.wait_for_timeout(50)
 manual=page.locator('#tvxV93ManualBoqEditor .tvx-v93-manual-row').last
 manual.locator('input[data-manual-field="description"]').fill('Site excavation')
 manual.locator('select[data-manual-field="unit"]').select_option(label='m³')
 manual.locator('input[data-manual-field="quantity"]').fill('12')
 manual.locator('input[data-manual-field="quantity"]').dispatch_event('change')
 page.wait_for_timeout(50)
 res['manualBOQ']=page.locator('#tvxV93BoqRows').inner_text()
 # Add BBS row
 for name,val in [('mark','B-01'),('memberRef','Beam M1'),('shapeCode','STRAIGHT'),('diameterMm','16'),('quantity','4'),('cutLengthMm','6000'),('densityKgM3','7850')]:
  page.locator(f'#tvxV93BbsForm [name="{name}"]').fill(val)
 page.locator('#tvxV93AddBbs').click(); page.wait_for_timeout(100)
 res['bbs']=page.evaluate("({rows:document.getElementById('tvxV93BbsRows').innerText,bars:document.getElementById('tvxV93BbsBars').textContent,length:document.getElementById('tvxV93BbsLength').textContent,mass:document.getElementById('tvxV93BbsMass').textContent})")
 # Add document register row and method statement details
 for name,val in [('ref','DWG-001'),('title','Foundation Layout'),('revision','A'),('date','2026-12-01'),('note','For review')]:
  page.locator(f'#tvxV93DocForm [name="{name}"]').fill(val)
 page.locator('#tvxV93DocForm [name="type"]').select_option(label='DRAWING')
 page.locator('#tvxV93DocForm [name="status"]').select_option(label='FOR REVIEW')
 page.locator('#tvxV93AddDoc').click()
 page.locator('#tvxV93Activity').fill('Foundation concrete works')
 page.locator('#tvxV93Sequence').fill('Excavate, inspect, place blinding, fix reinforcement, inspect and pour.')
 page.locator('[data-itp]').first.check()
 page.locator('[data-itp-note]').first.fill('ITP-01')
 # V92 reference analysis
 page.locator('#tvxV92Run').click(); page.wait_for_timeout(150)
 res['v92Analysis']=page.evaluate("({status:document.getElementById('tvxV92AnalysisStatus').textContent,available:!!window.TERRAVEX_STRUCTURAL_ANALYSIS_V92.getReport()})")
 with page.expect_download(timeout=10000) as dl:
  # if earlier click triggered immediate download, click again to capture
  page.locator('#tvxV93Generate').click()
 d=dl.value; d.save_as(str(out/'v93-report.html')); report_text=(out/'v93-report.html').read_text(); res['htmlReport']={'filename':d.suggested_filename,'bytes':(out/'v93-report.html').stat().st_size,'containsCombination':'1.0D' in report_text,'containsMoment':'45.0000' in report_text,'containsDocument':'Foundation Layout' in report_text,'containsMethodStatement':'Foundation concrete works' in report_text}
 # export JSON
 with page.expect_download(timeout=10000) as dl2: page.locator('#tvxV93ExportJson').click()
 d2=dl2.value; d2.save_as(str(out/'v93-pack.json')); pack=json.loads((out/'v93-pack.json').read_text())
 res['jsonExport']={'filename':d2.suggested_filename,'boqRows':len(pack['boq']['rows']),'bbsRows':len(pack['bbs']['rows']),'documents':len(pack['documents']),'analysisPresent':bool(pack.get('analysis')),'itpDone':sum(x['done'] for x in pack['itp'])}
 # csv exports
 with page.expect_download(timeout=10000) as d3: page.locator('#tvxV93ExportBoq').click()
 d3.value.save_as(str(out/'v93-boq.csv'))
 with page.expect_download(timeout=10000) as d4: page.locator('#tvxV93ExportBbs').click()
 d4.value.save_as(str(out/'v93-bbs.csv'))
 res['csvExports']={'boq':(out/'v93-boq.csv').stat().st_size,'bbs':(out/'v93-bbs.csv').stat().st_size}
 res['consoleErrors']=res['consoleErrors'][:20];res['pageErrors']=res['pageErrors'][:20]
 b.close()
print(json.dumps(res,indent=2))
if res.get('pageErrors') or res.get('consoleErrors') or not all(res.get('htmlReport',{}).get(k) for k in ['containsCombination','containsMoment','containsDocument','containsMethodStatement']):
 raise SystemExit('TERRAVEX v93 browser smoke test failed; inspect the JSON output above.')
if res.get('mounted',{}).get('duplicateIds'):
 raise SystemExit('Duplicate HTML IDs found in the mounted test page.')
print(f'QA download directory: {out}')
