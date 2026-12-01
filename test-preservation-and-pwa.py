from pathlib import Path
import re, sys, os
import tinycss2

pkg = Path(__file__).resolve().parents[1]
root = pkg / 'REPLACE_IN_PROJECT_ROOT'
rollback = pkg / 'ROLLBACK_TO_V85_1'
main_env = os.environ.get('TERRAVEX_MAIN_SOURCE_ROOT')
main = Path(main_env).resolve() if main_env else None
base_manifest = set((pkg/'QA/BASELINE_ASSET_MANIFEST.txt').read_text(encoding='utf-8').splitlines())

old_html = (rollback/'index.html').read_text(encoding='utf-8')
new_html = (root/'index.html').read_text(encoding='utf-8')
sw = (root/'sw.js').read_text(encoding='utf-8')
advanced = (root/'advanced-workbench.js').read_text(encoding='utf-8')

def ids(s):
    return re.findall(r'\bid=["\']([^"\']+)["\']', s, flags=re.I)
old_ids, new_ids = ids(old_html), ids(new_html)
assert old_ids == new_ids, f'Existing ID sequence changed: {len(old_ids)} -> {len(new_ids)}'
assert len(new_ids) == len(set(new_ids)), 'Duplicate static HTML IDs detected'
print(f'PASS Existing static HTML IDs/order preserved: {len(old_ids)}')

cache = re.search(r"const CACHE_NAME\s*=\s*['\"]([^'\"]+)['\"]", sw).group(1)
assert cache == 'terravex-apex-shell-v86-engineering-intelligence', cache
assert cache in advanced, 'PWA health checker cache namespace differs from service worker'
print('PASS Service Worker and PWA checker cache namespace match')

assets = [
 'engineering-project-component-studio.js',
 'engineering-project-component-studio.css',
 'engineering-intelligence-framework.js',
 'engineering-intelligence-framework.css',
 'engineering-accuracy-verification.js',
 'site-assessment-report.js',
 'site-assessment-report.css',
 'engineering-project-workspace.js',
 'advanced-workbench.js',
 'index.html', 'sw.js'
]
for name in assets:
    assert (root/name).is_file(), f'Missing replacement asset: {name}'
assert 'engineering-project-component-studio.js?v=86' in new_html
assert 'engineering-intelligence-framework.js?v=86' in new_html
assert "./engineering-project-component-studio.js" in sw
assert "./engineering-project-component-studio.css" in sw
assert "./engineering-intelligence-framework.js" in sw
assert "./engineering-intelligence-framework.css" in sw
print('PASS New Workspace/Framework assets are linked and cached')

# Confirm all SW-required files exist in either unchanged original project or replacement bundle.
block = re.search(r'const REQUIRED_SHELL\s*=\s*\[(.*?)\];', sw, re.S).group(1)
required = re.findall(r'["\']\./([^"\']+)["\']', block)
missing = [x for x in required if not (root/x).exists() and not (x in base_manifest and (main is None or (main/x).is_file()))]
assert not missing, 'Missing required shell assets: '+', '.join(missing)
print(f'PASS Service Worker required shell assets: {len(required)}/{len(required)} found')

# Original static markup does not gain any new section node: new sections are runtime appended.
assert 'id="tvxProjectComponentStudio"' not in new_html
assert 'id="tvxEngineeringIntelligencePanel"' not in new_html
component = (root/'engineering-project-component-studio.js').read_text(encoding='utf-8')
framework = (root/'engineering-intelligence-framework.js').read_text(encoding='utf-8')
assert "workspaceRoot.appendChild" in component or "root.appendChild" in component
assert 'root.appendChild(section)' in framework
print('PASS New Workspace sections are runtime-appended, not inserted into old static layout')

# Both scoped CSS files parse without parser errors.
for name in ['engineering-project-component-studio.css','engineering-intelligence-framework.css']:
    css = (root/name).read_text(encoding='utf-8')
    errors = [t for t in tinycss2.parse_stylesheet(css, skip_whitespace=True, skip_comments=True) if t.type == 'error']
    assert not errors, f'{name}: {errors}'
print('PASS New scoped CSS: zero parser errors')

# Script order guarantees Workspace is present before component studio and Framework.
pos = [new_html.rfind(f'<script src="{x}') for x in [
    'engineering-project-workspace.js', 'engineering-project-component-studio.js', 'engineering-intelligence-framework.js']]
assert all(x >= 0 for x in pos) and pos == sorted(pos), pos
print('PASS Script dependency order: Workspace -> Component Studio -> Intelligence Framework')
print('PRESERVATION_AND_PWA_QA: PASS')
