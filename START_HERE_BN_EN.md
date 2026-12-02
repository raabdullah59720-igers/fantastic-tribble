# TERRAVEX v101 — AI-ASSISTED ENGINEERING LIVE 3D MONITOR

## বাংলা নির্দেশনা

এই ZIP একটি **patch-only overlay**। এটি মূল অ্যাপ নয় এবং v90–v100 ইঞ্জিনের বিকল্প নয়। এটি বিদ্যমান `AI-Assisted Engineering Design & Construction Preparation System` / AEC Workbench-এর মধ্যে `UNIFIED ENGINEERING LIVE 3D MONITOR` নামে আলাদা section যোগ করে। পূর্বের Workbench anchor `id="page-aecworkbench"` না পেলে installer নিরাপত্তার জন্য থেমে যাবে।

### ইনস্টল
1. ZIP extract করুন।
2. সব patch file আপনার TerraVex GitHub repository-এর root-এ কপি করুন (existing files delete করবেন না)।
3. repository root-এ PowerShell খুলে চালান:

   `powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1`

4. installer `index.html`-এ unique CSS/JS link যোগ করবে এবং `index.html.pre-v101.bak` backup রাখবে। নতুন JS/CSS দুটোই root-এ থাকবে।
5. GitHub-এ commit/push করে Pages deploy হলে `Ctrl + Shift + R` দিন। AI-Assisted Engineering Design & Construction Preparation System খুলে page-এর নিচে v101 monitor section দেখুন।

Rollback:

`powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1 -Rollback`

Rollback pre-v101 `index.html` backup restore করবে এবং v101-এর দুই asset মুছবে।

### Monitor কী করে
- Parent AEC Workbench-এর `TERRAVEX_AEC_WORKBENCH` API থেকে selected source ও geometry document read করে।
- v90–v100-এর প্রকাশিত browser APIs-এর snapshot / report / state read-only ভাবে পর্যবেক্ষণ করে।
- 2D geometry view এবং orbitable projection view দেয়; canvas drag করে view ঘোরানো, wheel/controls দিয়ে zoom করা যায়।
- 2D SVG drawing, observed 3D wire geometry থাকলে OBJ, section-wise engine CSV, monitor JSON, এবং print-ready final report export দেয়।
- refresh, parent workbench DOM changes ও periodic snapshot polling দিয়ে update হয়।

### Engineering honesty / Devil's advocate safeguards
- Monitor নিজে কোনো structural analysis, FEM, code check বা optimization calculation চালায় না; সংশ্লিষ্ট v90–v100 engine-এর ফলাফল থাকলে সেটি প্রদর্শন করে।
- `API detected` মানে module উপস্থিত; এটি successful design verification নয়।
- কোনো engine অনুপস্থিত/ফলাফল খালি/ত্রুটিপূর্ণ হলে তা `N/A`, `API`, বা `ERROR` হিসেবে দেখায়; অনুমান করে pass/fail বানায় না।
- 2D drawing-কে extrude করে fake 3D solid বানায় না। Z-depth না থাকলে OBJ export disabled থাকে এবং 3D view-তে planar preview-এর warning থাকে।
- SVG export observed geometry only; OBJ export observed coordinate wire geometry only, watertight solid/mesh নয়।
- Final Report হলো monitoring summary; stamped engineering report, construction approval, code compliance certificate বা independent design check নয়।

## English quick reference

- Target mount: `#page-aecworkbench` (inside the AI-assisted AEC workbench page).
- Install: `powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1`
- Rollback: `powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1 -Rollback`
- New runtime assets: `terravax-ai-live-3d-monitor-v101.js` and `terravax-ai-live-3d-monitor-v101.css`.
- Only `index.html` and the two new assets are changed/added; no existing module or service worker is overwritten.
- The monitor requires the parent workbench and whatever v90–v100 modules are actually installed and expose the documented APIs.
