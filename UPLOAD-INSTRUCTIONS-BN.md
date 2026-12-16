# TERRAVEX v187.1.0 — GitHub Root Overlay

এই ZIP-টি `fantastic-tribble-main (29).zip`-এ দেওয়া Terravex source tree-এর জন্য তৈরি করা হয়েছে। ZIP-এর runtime files সরাসরি repository-root layout-এ আছে; `PATCH/` বা `fantastic-tribble-main/` নামে অতিরিক্ত nested folder নেই।

## গুরুত্বপূর্ণ: GitHub ZIP নিজে extract করে না

ZIP ফাইলটিকে GitHub repository-তে একক `.zip` হিসেবে upload করলে app upgrade সক্রিয় হবে না। আগে ZIP extract করতে হবে, তারপর extracted root থেকে নিচের **তিনটি runtime file** repository root-এ upload করতে হবে:

| File | GitHub action |
|---|---|
| `index.html` | Existing file replace |
| `sw.js` | Existing file replace |
| `design-intelligence-field-cad-export-v187.js` | New file add |

তিনটি ফাইল একই folder-এ থাকবে, যেখানে বর্তমান `index.html` আছে। নতুন `PATCH/` folder তৈরি করবে না। `index.html` অন্য folder-এ সরাবে না।

## GitHub Web UI steps

1. Current repository/branch-এর backup বা branch তৈরি করো।
2. Upgrade ZIP extract করো।
3. GitHub repository-এর published root folder খোলো, যেখানে বর্তমান `index.html` আছে।
4. **Add file → Upload files** নির্বাচন করো।
5. Extracted ZIP root থেকে উপরের তিনটি runtime file একসঙ্গে select করে drag-and-drop করো।
6. GitHub `index.html` ও `sw.js`-কে replacement এবং নতুন JS-কে addition হিসেবে দেখালে changes review করো।
7. সঠিক publishing branch-এ commit করো।
8. Pages deployment complete হলে site খুলে `Ctrl + Shift + R` চাপো। Installed PWA থাকলে app বন্ধ করে online অবস্থায় আবার খোলো, যাতে service worker v202 shell activate করতে পারে।

`UPLOAD-INSTRUCTIONS-BN.md`, `PATCH-MANIFEST-v187.1.0.json` এবং `QA/` repository-তে রাখা বাধ্যতামূলক নয়। এগুলো QA ও installation reference। Runtime upgrade-এর জন্য তিনটি file-ই যথেষ্ট।

## Upload compatibility / preservation

- Runtime files: 3টি; সবগুলো 1 MB-এর নিচে।
- Added file: 1টি; replaced file: 2টি; deleted file: 0টি।
- `index.html`-এ শুধু একটি deferred exporter script reference যোগ হয়েছে।
- `sw.js`-এ শুধু shell cache version v202 এবং exporter shell entry যোগ হয়েছে।
- Existing engineering engines, CSS, project data, Local Storage ও IndexedDB পরিবর্তন করা হয়নি।
- Runtime-এ কোনো নতুন npm package, CDN library বা external dependency লাগবে না।

## Target baseline check

এই patch-এর `index.html` এবং `sw.js` original uploaded baseline থেকে তৈরি। আগের v187.0.0 patch-এর exact known hashes-ও `PATCH-MANIFEST-v187.1.0.json`-এ compatible predecessor হিসেবে রাখা হয়েছে। তাই repository-র file এই দুই known state-এর যেকোনো একটির সঙ্গে মিলে গেলে direct replacement করা যায়। অন্য কোনো hash হলে সরাসরি overwrite করবে না: GitHub-এর বর্তমান file-এ শুধু নতুন exporter script reference, cache version ও `REQUIRED_SHELL` entry merge করবে। এতে তোমার পরের custom changes হারাবে না।

**Pre-upload check (recommended):** repository clone করে চালাও:

```bash
node QA/preflight-live-repo.cjs /path/to/cloned/repository
```

দুটো ফাইলই original baseline বা আগের v187.0.0 known state হলে `TARGET REPOSITORY PREFLIGHT: PASS` দেখাবে। অচেনা hash হলে `MERGE REQUIRED` দেখাবে; তখন direct overwrite করবে না।

## Installation verification

Browser Console-এ চালাও:

```js
window.TERRAVEX_DESIGN_INTELLIGENCE_FIELD_CAD_V187?.version
```

Expected: `187.1.0`

এরপর Design Intelligence panel-এ তিনটি action দেখা উচিত:

- DOWNLOAD 2D FIELD CAD PACKAGE · ZIP
- DOWNLOAD 3D DETAIL CAD PACKAGE · ZIP
- DOWNLOAD COMPLETE FIELD CAD PACKAGE · ZIP

Existing Annotated 2D DXF, Annotated 3D DXF, SVG, HTML report ও JSON actions অপরিবর্তিত থাকবে।

## QA commands (optional)

Node.js 18+ এবং original unpatched source folder থাকলে:

```bash
node QA/test-design-intelligence-field-cad-v1871.cjs /path/to/unpatched/fantastic-tribble-main
```

Chromium QA-এর জন্য Python Playwright, Chromium এবং একই source folder প্রয়োজন:

```bash
TERRAVEX_SOURCE_ROOT=/path/to/unpatched/fantastic-tribble-main python QA/browser-download-smoke-v1871.py
```

## Rollback

Backup commit/branch থেকে আগের `index.html` ও `sw.js` restore করো এবং শুধু নতুন `design-intelligence-field-cad-export-v187.js` file delete করো। Project data বা অন্য engineering modules delete/reset করবে না।

## Engineering release boundary

DXF parser/structural QA pass হওয়া construction approval নয়। Missing inputs `HOLD` থাকবে। 3D output হলো source-engineered open-face mesh / coordination wireframe; closed solid BIM বা true Paper Space/plot-layout output নয়। Construction issue-এর আগে qualified discipline engineer, surveyor এবং applicable authority review/approval আবশ্যক।
