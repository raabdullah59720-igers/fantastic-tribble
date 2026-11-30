# TERRAVEX LIVE 3D MONITOR FIX — V83

## এই প্যাকেজ কেন তৈরি করা হয়েছে

আগের Live 3D Monitor আপডেটের পর V82 Site Assessment আপডেট বসানোর সময় `advanced-workbench.js` এবং `index.html` আবার V77-ভিত্তিক ফাইলে প্রতিস্থাপিত হয়েছিল। ফলে V80-এর embedded Native WebGL Monitor Integration আর থাকেনি। V82-এর আগের rendering logic-এ Catalogue Design select করা না থাকলে `engThreeModelStage` লুকিয়ে দেওয়া হতো এবং 2.5D canvas দেখানো হতো। তাই Section 01-এর Base Project নিজে থেকে Live 3D Monitor-এ আসত না।

V83 হলো V82 Site Assessment feature ও V80 Live 3D renderer-এর সমন্বিত patch। এটি আগের V78/V79/V80 ZIP আলাদা করে Install করার জন্য নয়।

## V83-তে কী ঠিক করা হয়েছে

1. **Base Section 01 massing:** Catalogue থেকে কিছু select না করলেও Section 01-এর `sitePoints`, storey, height ও coverage থেকে 3D building massing তৈরি হয়।
2. **Embedded Native WebGL:** Renderer `advanced-workbench.js`-এর মধ্যেই আছে। আলাদা runtime JS বা Three.js CDN Load-এর ওপর নির্ভর করতে হয় না।
3. **Selected Design Overlay:** Catalogue থেকে frame, foundation, staircase, roof, balcony, core, systems ইত্যাদি select করলে সেগুলো base building-এর ওপর schematic overlay হিসেবে আসে।
4. **Render lifecycle:** Engineering Studio খুললে renderer resume ও resize হয়; অন্য page-এ গেলে animation pause হয়। Calculate বা input update হলে monitor পুনরায় render হয়।
5. **Persistent monitor mount:** 3D এবং 2D viewer বিদ্যমান output dock-এ রাখা হয়; নতুন duplicate canvas বা duplicate ID তৈরি করা হয়নি।
6. **Controls:** Glass / Solid / Wireframe, Auto Rotate, Reset View, mouse drag orbit, wheel zoom এবং double-click reset।
7. **Visible fallback:** WebGL/Shader unavailable হলে monitor blank বা text-only হয় না; visible 2.5D visual fallback এবং কারণের status দেখায়। এটি Native 3D-এর বিকল্প, Native 3D নয়।
8. **V82 feature preserved:** Site Assessment report module এবং Engineering Depth module প্যাকেজে V82-এর একই সংস্করণে রাখা হয়েছে। Optional location-based Site Assessment workflow বাদ দেওয়া হয়নি।
9. **PWA cache:** Cache namespace V83 করা হয়েছে, যাতে পুরোনো app-shell cache থেকে আগের `advanced-workbench.js` ফেরত আসার ঝুঁকি কমে।

> এই 3D Monitor হলো Section 01 input-ভিত্তিক conceptual visual massing; এটি BIM/FEM/structural analysis বা construction model নয়।

## ইনস্টল করার নিয়ম

1. GitHub repository-এর বর্তমান ZIP/branch backup রাখো।
2. এই ZIP Extract করো।
3. `REPLACE_IN_PROJECT_ROOT` ফোল্ডারের **সাতটি ফাইল** repository-এর Root-এ Copy করে Replace/Upload করো।
4. অন্য কোনো App file Delete বা Rename করবে না।
5. GitHub-এ Commit ও Push করো; Pages deployment সম্পন্ন হলে App খুলবে।
6. App-এর **Source Health & PWA** প্যানেল থেকে **Refresh cached app shell** চালাও। তারপর একবার `Ctrl + Shift + R` চাপো।
7. Engineering Studio খুলে Section 01-এ valid input রেখে **Calculate** চাপো। Catalogue থেকে কোনো design select না করলেও Base 3D Massing দেখা উচিত।

### কোন ফাইলগুলো Replace হবে

| ফাইল | কাজ |
|---|---|
| `index.html` | Live monitor mount, নতুন asset version ও V82 Site Assessment link বজায় রাখা |
| `advanced-workbench.js` | Embedded WebGL renderer, Base Massing path, render/resume lifecycle ও diagnostics |
| `advanced-workbench.css` | Monitor viewport/canvas visibility, sizing ও dock layout |
| `sw.js` | V83 cache namespace ও app-shell refresh |
| `engineering-depth-system.js` | V82-compatible copy; depth/engineering companion feature বজায় রাখা |
| `site-assessment-report.js` | V82-compatible copy; optional location-based site report বজায় রাখা |
| `site-assessment-report.css` | V82-compatible copy; Site Assessment UI styling বজায় রাখা |

প্রথম চারটি ফাইলের Live Monitor/PWA integration V83-তে আপডেট হয়েছে। শেষ তিনটি ফাইল V82-এর একই সংস্করণ, compatibility বজায় রাখতে প্যাকেজে রাখা হয়েছে।

## Install-এর পর 3D সত্যিই চলছে কি না পরীক্ষা

Chrome-এ App খুলে Engineering Studio-তে যাও। তারপর `F12` → Console-এ চালাও:

```javascript
TERRAVEX_LIVE_3D_MONITOR.getStatus()
```

আর Engineering API থেকে:

```javascript
TERRAVEX_ENGINEERING_STUDIO.getLive3DStatus()
```

Native WebGL ঠিকমতো চললে অন্তত এই শর্তগুলো সত্য হওয়া উচিত:

- `version: "v83-integrated"`
- `engine: "native-webgl"`
- `rendered: true`
- `stageFound: true`
- `stageVisible: true`
- `canvasConnected: true`
- `renderCount` শূন্যের বেশি
- `stageWidth` এবং `stageHeight` শূন্য নয়

`engine: "2.5d-fallback"` দেখালে 3D GPU/Shader পাওয়া যায়নি; fallback দৃশ্যমান থাকবে, কিন্তু সেটি Native 3D নয়। `stageVisible: false` অথবা width/height শূন্য হলে monitor container/page layout এখনো hidden থাকতে পারে। Console output ও Screenshot দিয়ে সেটি আলাদা করে নির্ণয় করা যাবে।

## Rollback

V83-এর পরিবর্তন ফিরিয়ে V82 অবস্থায় যেতে হলে `ROLLBACK_TO_V82` থেকে চারটি ফাইল—`index.html`, `advanced-workbench.js`, `advanced-workbench.css`, `sw.js`—repository Root-এ Copy করে Replace করো। Site Assessment-এর তিনটি V82 module রেখে দেবে।

## সীমাবদ্ধতা ও QA

- Native WebGL API call, generated geometry, buffer upload, draw call এবং UI integration mock WebGL runtime-এ পরীক্ষা করা হয়েছে।
- WebGL unavailable fallback-ও mock context-এ পরীক্ষা করা হয়েছে।
- V82 Site Assessment ও Engineering report regression tests চালানো হয়েছে।
- CSS parse, HTML duplicate ID, JavaScript syntax ও required Service Worker assets পরীক্ষা করা হয়েছে।
- **তোমার GitHub Pages deployment এবং তোমার কম্পিউটারের বাস্তব GPU/Chrome-এ Visual Acceptance Test এই পরিবেশে করা হয়নি।** তাই Install-এর পর `getStatus()` দিয়ে Native WebGL বাস্তবে সক্রিয় হয়েছে কি না নিশ্চিত করতে হবে।
