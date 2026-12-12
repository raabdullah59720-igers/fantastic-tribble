# TERRAVEX — 01B Category Selector → 03 Live 3D Sync Upgrade v167.0.0

এই প্যাকেজটি TerraVex-এর v166.0.0 installation-এর ওপর incremental upgrade। এটি `01B / CATEGORY-BASED DESIGN SELECTOR` থেকে নির্বাচিত design composition-কে `03 / LIVE 3D CONCEPT MASSING`-এ একই ordered component identity ও metadata-সহ পাঠায় এবং rendered model-এর সঙ্গে full snapshot মিলিয়ে তারপরই `SYNCED` দেখায়।

## Repository patch

`PATCH/`-এর ৩টি ফাইল repository root-এ একই নামে replace করতে হবে:

- `index.html`
- `advanced-workbench.js`
- `sw.js`

আগের v162–v166 dependency JavaScript/CSS files delete করা যাবে না। বিস্তারিত `DOCS/INSTALL-BN.md` দেখুন।

## What this upgrade changes

- 01B card add/remove এবং basket-chip remove—সব composition mutation একই preview event publisher ব্যবহার করে।
- 03 monitor সর্বশেষ selector event-এর `components`-কেই source of truth ধরে; stale committed selection দিয়ে তা override করে না।
- component list-এর normalized full JSON snapshot, compact fingerprint, manifest count এবং ordered manifest IDs মিললে তবেই `SYNCED` হয়।
- monitor-এ সব selected component-এর source/category/render-status manifest দেখা যায়।
- Building, architecture, windows, stairs, future structural এবং curated pile options-এর visual/annotation/hold classification উন্নত করা হয়েছে।
- Cache-busting ও Service Worker cache version v167.0.0 করা হয়েছে।

## Important limitation

`SYNCED` মানে 01B selection identity ও renderer manifest একই—এটি engineering approval বা exact source-CAD reproduction নয়। অনেক PDF-derived record name-only; তাদের ক্ষেত্রে Live 3D একটি family-matched schematic overlay দেখায় এবং `SOURCE DIMENSIONS NOT PROVIDED` দেখায়। Curated pile load-transfer options annotation-only এবং unsupported pile-group arrangements HOLD থাকে।

## QA

`QA/`-এর Node.js regression tests চালাতে repository root থেকে:

```bash
node QA/test-catalog-classification-v167.cjs
node QA/test-live3d-full-catalog-coverage-v167.cjs
node QA/test-v167-sync-guards-and-selector-paths.cjs
```

পরীক্ষার ফল ও পরিচিত সীমাবদ্ধতা `DOCS/SYNC-AND-VISUAL-COVERAGE-BN.md` ও `QA/QA-RESULTS-v167.md`-এ দেওয়া আছে।
