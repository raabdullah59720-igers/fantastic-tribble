import asyncio, json, os, subprocess
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(os.environ.get('TERRAVEX_SOURCE_ROOT', '.')).resolve()
FIXTURE = json.loads((ROOT/'QA/browser-fixture.json').read_text(encoding='utf-8'))
DOWNLOADS = Path('/mnt/data/terravax_v1871/browser-downloads')
DOWNLOADS.mkdir(parents=True, exist_ok=True)

SCRIPTS = [
    'engineering-computational-design-accuracy-core-v113.js',
    'engineering-cad-master-engine-v171.js',
    'engineering-dxf-detail-completeness-v186.js',
    'engineering-architectural-geometry-master-v172.js',
    'engineering-construction-detail-coordination-v185.js',
]

async def main():
    records=[]
    page_errors=[]
    console_errors=[]
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox','--disable-dev-shm-usage'])
        context=await browser.new_context(accept_downloads=True, service_workers='block', viewport={'width':1360,'height':900})
        page=await context.new_page()
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        page.on('console', lambda m: console_errors.append(m.text) if m.type=='error' else None)
        await page.set_content('''<!doctype html><meta charset="utf-8"><title>Terravex v187.1 browser QA</title>
          <main><section id="tvxStudioAutoReview"><div class="tvx-auto-actions"><button id="existing-control">Existing Design Intelligence control</button></div></section></main>
          <textarea id="tvxArchV172Editor"></textarea><textarea id="tvxDetailV185Editor"></textarea>
          <style>body{font:16px Arial;padding:24px}.tvx-auto-actions{display:flex;gap:8px;flex-wrap:wrap}.btn{padding:10px 14px;border:1px solid #888;background:#eee;cursor:pointer}.btn:disabled{opacity:.5}#tvxStudioAutoReview{max-width:1100px}</style>''')
        for name in SCRIPTS:
            await page.add_script_tag(content=(SOURCE/name).read_text(encoding='utf-8'))
        await page.evaluate('''(fixture)=>{
          const c=fixture.canonical, g=fixture.geometry, d=fixture.detail;
          const geo=window.TERRAVEX_ARCHITECTURAL_GEOMETRY_MASTER_V172;
          const det=window.TERRAVEX_CONSTRUCTION_DETAIL_COORDINATION_V185;
          geo.importJSON(JSON.stringify(g),c);
          det.importJSON(JSON.stringify(d),c);
          const gr=geo.buildArtifacts(c,{geometryInput:g});
          const floor=gr.artifacts.find(x=>/A-101-.*FLOOR-PLAN.*\\.dxf$/i.test(x.name));
          const mesh=gr.artifacts.find(x=>/03-3D\\/.*\\.dxf$/i.test(x.name));
          if(!floor||!mesh) throw new Error('Could not create real v172 base DXF fixtures.');
          const model={projectTitle:c.project.title,floors:1,floorHeight:3,shape:'RECTANGULAR',dimA:10,dimB:10};
          window.TERRAVEX_ENGINEERING_STUDIO={getLatest:()=>model,getUnifiedProjectModel:()=>c,buildPlanDxf:()=>floor.content,buildDxf:()=>mesh.content};
          window.TERRAVEX_ENGINEERING_AUTOMATION={getStudioAudit:()=>({status:'QA REVIEW',issues:[]}),appendDxfNotes:content=>content};
          document.getElementById('tvxArchV172Editor').value=JSON.stringify(g);
          document.getElementById('tvxDetailV185Editor').value=JSON.stringify(d);
          window.__v187Fixture={revision:c.revision,geoDXFs:gr.artifacts.filter(x=>/\\.dxf$/i.test(x.name)).length};
        }''', FIXTURE)
        await page.add_script_tag(content=(ROOT/'design-intelligence-field-cad-export-v187.js').read_text(encoding='utf-8'))
        await page.wait_for_timeout(250)
        ui=await page.evaluate('''()=>({api:window.TERRAVEX_DESIGN_INTELLIGENCE_FIELD_CAD_V187?.version,
          buttons:[...document.querySelectorAll('[data-tvx-di-fieldcad]')].map(x=>({mode:x.dataset.tvxDiFieldcad,visible:!!x.offsetParent,disabled:x.disabled})),
          existing:!!document.getElementById('existing-control'),fixture:window.__v187Fixture})''')
        if ui['api']!='187.1.0' or len(ui['buttons'])!=3 or not ui['existing']:
            raise RuntimeError('Browser UI mount failed: '+json.dumps(ui))
        for mode in ['2d','3d','complete']:
            async with page.expect_download(timeout=60000) as download_info:
                await page.locator(f'[data-tvx-di-fieldcad="{mode}"]').click()
            download=await download_info.value
            target=DOWNLOADS/download.suggested_filename
            await download.save_as(target)
            subprocess.run(['unzip','-tq',str(target)],check=True,capture_output=True)
            listing=subprocess.run(['unzip','-Z1',str(target)],check=True,capture_output=True,text=True).stdout.splitlines()
            dxf_count=sum(x.lower().endswith('.dxf') for x in listing)
            expected={'2d':41,'3d':3,'complete':44}[mode]
            if dxf_count!=expected:
                raise RuntimeError(f'{mode} DXF count {dxf_count}, expected {expected}')
            status=await page.locator('#tvxDiFieldCadStatusV187').inner_text()
            records.append({'mode':mode,'file':target.name,'bytes':target.stat().st_size,'entries':len(listing),'dxfCount':dxf_count,'zipIntegrity':'PASS','status':status})
        if page_errors or console_errors:
            raise RuntimeError('Browser errors: '+json.dumps({'page':page_errors,'console':console_errors}))
        await browser.close()
    print(json.dumps({'chromium':'144','uiMount':'PASS','legacyControlPreserved':True,'downloads':records,'pageErrors':page_errors,'consoleErrors':console_errors},ensure_ascii=False,indent=2))

asyncio.run(main())
