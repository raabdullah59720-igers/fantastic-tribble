# TERRAVEX v101.1 — AEC LIVE MONITOR PERSISTENCE HOTFIX

## কেন এই hotfix
পুরোনো v101 monitor প্রথমে mount হলেও parent AEC workbench page পরে DOM content rebuild করলে monitor DOM থেকে হারিয়ে যেতে পারত, আর পুরোনো runtime সেটিকে mounted ভেবে আর attach করত না। v101.1 document-level observer ও periodic parent check দিয়ে monitor হারালে স্বয়ংক্রিয়ভাবে পুনরায় mount করে। পুরোনো query-string cache-ও `v=101.1` দিয়ে refresh করা হয়।

## বাংলা নির্দেশনা
1. ZIP extract করুন।
2. patch-এর সব ফাইল TerraVex repository root-এ কপি করুন; existing files delete করবেন না।
3. repository root-এ PowerShell খুলে চালান:

   `powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1`

4. Installer `page-aecworkbench` anchor যাচাই করবে, পুরোনো index/runtime-এর backup রাখবে এবং JS/CSS asset refresh করবে। Anchor না থাকলে নিরাপত্তার জন্য থেমে যাবে।
5. GitHub-এ commit/push করুন। Pages deploy হলে `Ctrl + Shift + R` দিয়ে hard refresh করুন। তারপর Engineering → AI-Assisted Engineering Design & Construction Preparation System খুলে monitor section-এর নিচ পর্যন্ত scroll করুন।

Rollback:

`powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1 -Rollback`

এটি available pre-v101 `index.html`, JS ও CSS backup restore করবে; প্রথম install-এর backup না থাকলে patch assets সরাবে।

## Install status যাচাই
Chrome DevTools → Console-এ চালান:

`window.TERRAVEX_AI_LIVE_3D_MONITOR_V101.getMountStatus()`

Expected: `{ targetFound: true, mounted: true, targetId: "page-aecworkbench" }`.
যদি API undefined হয়, runtime script index-এ load হয়নি। যদি `targetFound:false` হয়, deployed index-এ expected AEC page anchor নেই। যদি `targetFound:true` কিন্তু `mounted:false` হয়, browser console error এবং actual app source দরকার।

## Monitor scope
- Parent AEC Workbench API ও v90–v100 exposed browser APIs থেকে read-only snapshot নেয়।
- 2D SVG, observed 3D wire-geometry থাকলে OBJ, section-wise CSV, JSON ও print-to-PDF monitoring summary export করে।
- 2D geometry-কে fake 3D solid বানায় না; non-planar Z-depth না থাকলে OBJ export disabled থাকে।
- এটি structural analysis/FEM/code-check calculation চালায় না; engine status detected হওয়া verification pass বোঝায় না। Report signed design certificate বা construction approval নয়।

## English quick reference
- Target: `#page-aecworkbench`.
- Install: `powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1`
- Rollback: `powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v101.ps1 -Rollback`
- Runtime files: `terravax-ai-live-3d-monitor-v101.js` and `.css`.
- Auto-remount support handles host-page re-renders and updates stale `v=101` cache links to `v=101.1`.
