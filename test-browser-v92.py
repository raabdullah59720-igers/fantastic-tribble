from playwright.sync_api import sync_playwright
from pathlib import Path
import json
patch=Path(__file__).parent
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
    page=browser.new_page(viewport={'width':1440,'height':1100}, accept_downloads=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('<!doctype html><html><head><style>.page{display:none}.page.active{display:block}</style></head><body><main><section id="page-aecworkbench" class="page"></section></main></body></html>')
    page.add_style_tag(path=str(patch/'engineering-structural-analysis-engine-v92.css'))
    page.add_script_tag(path=str(patch/'engineering-structural-analysis-engine-v92.js'))
    page.wait_for_selector('#tvxV92StructuralPanel', state='attached')
    result={}
    result['initial'] = page.locator('#tvxV92AnalysisStatus').inner_text()
    hidden_size=page.evaluate("document.getElementById('tvxV92ModelCanvas').width")
    page.locator('#page-aecworkbench').evaluate("e=>e.classList.add('active')")
    page.wait_for_function("document.getElementById('tvxV92ModelCanvas').width > 320")
    result['hiddenCanvasBackingWidth']=hidden_size
    result['visibleCanvasBackingWidth']=page.evaluate("document.getElementById('tvxV92ModelCanvas').width")
    page.locator('#tvxV92Run').click()
    page.wait_for_function("document.getElementById('tvxV92AnalysisStatus').textContent.includes('SOLVED')")
    result['demoStatus']=page.locator('#tvxV92AnalysisStatus').inner_text()
    result['summary']=page.locator('#tvxV92Summary').inner_text()
    result['reactionsRows']=page.locator('#tvxV92Reactions tr').count()
    result['memberRows']=page.locator('#tvxV92MemberResults tr').count()
    result['sfdCanvas'] = page.evaluate("({w:document.getElementById('tvxV92ShearCanvas').width,h:document.getElementById('tvxV92ShearCanvas').height})")
    # Select second load combination and check scaling.
    page.locator('#tvxV92ComboSelect').select_option('C2')
    result['comboSummary']=page.locator('#tvxV92Summary').inner_text()
    # Edit member UDL via UI and rerun analysis.
    page.locator('[data-member-load="D"]').fill('-8')
    page.locator('#tvxV92Run').click()
    page.wait_for_function("document.getElementById('tvxV92AnalysisStatus').textContent.includes('SOLVED')")
    result['editedLoadStatus']=page.locator('#tvxV92AnalysisStatus').inner_text()
    # Exercise the member point-load editor and its load path.
    page.locator('[data-member-load="D"]').fill('0')
    page.locator('[data-point-case]').select_option('D')
    page.locator('[data-point-load="P"]').fill('-10')
    page.locator('[data-point-load="ratio"]').fill('0.5')
    page.locator('#tvxV92Run').click()
    page.wait_for_function("document.getElementById('tvxV92AnalysisStatus').textContent.includes('SOLVED')")
    result['pointLoadSummary']=page.locator('#tvxV92Summary').inner_text()
    # Try report export and JSON export.
    with page.expect_download() as d1: page.locator('#tvxV92Report').click()
    result['reportDownload']=d1.value.suggested_filename
    with page.expect_download() as d2: page.locator('#tvxV92ExportJson').click()
    result['jsonDownload']=d2.value.suggested_filename
    # Mobile layout smoke test.
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_timeout(100)
    result['mobilePanelWidth']=page.locator('#tvxV92StructuralPanel').evaluate('(e)=>e.getBoundingClientRect().width')
    result['errors']=errors
    browser.close()
print(json.dumps(result,indent=2))
