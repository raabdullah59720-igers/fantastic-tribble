# TERRAVEX v131 — Footprint Selection → LIVE 3D Monitor Sync Fix

## লক্ষ্য

`03 · Plot / footprint geometry` selector থেকে নতুন/পুরোনো shape নির্বাচন করার পর `LIVE 3D CONCEPT MASSING` monitor-এ একই geometry নিশ্চিতভাবে recalculte ও re-render করা। Shape বদলালে camera fit/reset হবে এবং monitor-এর selected/calculated/rendered shape ID মিলিয়ে status দেখাবে।

## পূর্বশর্ত

- Repository-তে v130 upgrade ইতিমধ্যে install করা থাকতে হবে।
- v128 `footprint-geometry-library-v128.js`, v130 `footprint-render-geometry-v130.js`, v129 interior room module এবং বর্তমান `advanced-workbench.js` থাকতে হবে।
- এই patch তাদের কোনো geometry/solver source replace করে না।

## GitHub installation

ZIP-এর root থেকে নিচের কাজগুলো করো:

### Replace
1. `index.html`
2. `sw.js`

### Add
3. `footprint-live3d-selection-bridge-v131.js` — repository root-এ।

`QA/` ও documentation files repository root-এ রাখা optional; runtime-এর জন্য দরকার নেই।

## Deploy ও cache refresh

1. তিনটি application file সঠিক root path-এ আছে নিশ্চিত করো।
2. GitHub-এ commit/push করো এবং Pages deployment complete হতে দাও।
3. App-এর সব পুরোনো tab বন্ধ করে আবার খোলো অথবা `Ctrl + Shift + R` দিয়ে hard refresh করো।
4. Engineering Section খুলে `03 · Plot / footprint geometry` থেকে একটি নতুন shape নির্বাচন করো।
5. প্রায় অর্ধ সেকেন্ডের synchronization debounce শেষে monitor status-এ `LIVE 3D FOOTPRINT SYNCED` এবং selected shape-এর নাম দেখা উচিত।
6. নতুন shape বদলালে camera view auto-fit/reset হবে।

## কীভাবে কাজ করে

- Visible `engGeometry` selector-কে authoritative selection হিসেবে নেয়।
- Existing calculation queue শেষ হওয়ার পর shared Engineering Studio `calculate()` পুনরায় চালায়।
- Hidden `engShape`-এর সঙ্গে selector মিলিয়ে নেয়।
- একই calculation result native live monitor-এ force-render করে।
- Camera reset/fit করে এবং monitor-reported shape ID মিলিয়ে দেখে।
- Mismatch থাকলে পুরোনো shape-কে নতুন shape বলে দেখায় না; monitor status-এ mismatch জানায়।

## Preservation

এই patch-এ কেবল `index.html` ও `sw.js` replace এবং একটি additive JS file add হয়। `advanced-workbench.js`, footprint geometry library, tessellator, v129 room geometry module, TABGES, Structural, RCC, Steel, Geotechnical, BIM, MEP, Fusion, Site Plotting ও অন্যান্য solver source files replace/delete করা হয় না।
