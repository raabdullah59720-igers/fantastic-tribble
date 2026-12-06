# TERRAVEX v145 · Engineering Panel QA Report

## Patch scope

এই cumulative patch-এ repository root-এর ৩টি file replace হয়:

- `index.html`
- `advanced-workbench.js`
- `sw.js`

অন্য কোনো panel, module, control, data file বা export engine remove/rename করা হয়নি। Existing `setupCommandPalette()`-সহ আগের code path অক্ষত রাখা হয়েছে।

## Confirmed source defects corrected

1. **PWA cache version mismatch:** application health checker `terravex-apex-shell-v118-site-plotting-animation` cache খুঁজছিল, অথচ supplied service worker `terravex-apex-shell-v144-0-live3d-stability-cad-readability` তৈরি করছিল। ফলে PWA refresh/status audit ভুল করে shell incomplete দেখাতে পারত। v145 patch current service-worker cache prefix detect করে এবং deployed `sw.js` থেকে required/optional asset list পড়ে audit করে।
2. **Stale cache audit asset list:** পুরোনো audit-এর বহু v118-era filename বর্তমান app shell-এর সঙ্গে মেলেনি। এখন service worker-এর নিজস্ব বর্তমান `REQUIRED_SHELL` authoritative list হিসেবে ব্যবহৃত হয়। Optional gaps আলাদা warning হিসেবে দেখানো হয়, required shell fail না হলে install status অকারণে block করা হয় না।
3. **Engineering Reset UI desynchronisation:** Reset geometry/layout select value ফেরত দিলেও dimension label, disabled-state ও layout description refresh করছিল না। Reset handler এখন recalculation-এর আগে `updateShapeInputs()` এবং `updateLayoutDescription()` চালায়।
4. **Release cache-busting:** workbench CSS/JS reference, app release marker এবং service worker shell cache v145-এ bump করা হয়েছে।

## Verification results

- All root JavaScript files: `node --check` syntax validation PASS.
- HTML IDs: 2,091 found, 2,091 unique, 0 duplicates.
- Manual input → design → output pack regression: PASS. Fixture preserved 52 m × 29 m dimensions, 10 storeys, 3.6 m floor-to-floor height and 35% coverage; pack committed and model/DXF revision matched.
- Field package runtime: PASS. Fixture generated a ZIP with 14 entries; 17 unavailable/gated deliverables remained disclosed in its gap register.
- Unified model and DXF regression: PASS. 86 output artifacts in the test fixture.
- Footprint visual fidelity: PASS.
- UI event path: PASS, including 96-vertex ellipse footprint and 94-triangle tessellation in the test fixture.
- Concept catalog render: PASS. 32 concepts × 4 view cases = 128 cases, zero concept failures.
- v116 model-output accuracy regression: PASS when its test fixture was supplied the actual v130 tessellator module already required and loaded by the application. The original standalone test fixture omitted that dependency and initially produced an outline-only false negative.
- v145 PWA audit unit test: PASS. A simulated GitHub Pages subpath resolved all 155 required shell entries; six missing optional enhancement JS/CSS entries were detected without blocking the required shell.

## Known source gaps not fabricated

The uploaded ZIP references these six optional enhancement files but does not contain their source bytes:

- `engineering-computational-design-accuracy-core-v113.js`
- `engineering-computational-design-accuracy-core-v113.css`
- `storm-to-fusion-research-chamber-v123.js`
- `storm-to-fusion-research-chamber-v123.css`
- `design-output-fidelity-v136.js`
- `design-output-fidelity-v136.css`

They are already classified as optional by the supplied service worker. Their references were preserved. No empty/no-op replacement was created because that would hide missing functionality rather than restore it. Seven optional `LEGAL/*.md` documents are also absent from the supplied ZIP.

## Verification limits

- No live GitHub Pages deployment test was possible from this environment.
- Chromium visual smoke testing was blocked by the execution environment (`net::ERR_BLOCKED_BY_ADMINISTRATOR`); therefore pixel-level layout, actual click-through rendering and GPU/WebGL behaviour are not claimed as browser-verified.
- Live provider feed connectivity, physical-device performance, desktop AutoCAD opening and real-world construction accuracy were not tested.
- Some historical test scripts still assert older v69/v75 cache names or DOM order and are not valid v145 contracts. Their stale version assertions were not used as current pass criteria.

## Engineering boundary

All existing engineering outputs remain concept-stage / coordination outputs. Passing software tests does not certify structural safety, code compliance, a permit, a signed drawing or construction readiness. Independent professional review remains necessary.
