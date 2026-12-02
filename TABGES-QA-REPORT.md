# TABGES v103.0.0 — Source Audit & QA Report

## Integration scope

Baseline: user-uploaded `fantastic-tribble-main (15).zip` (412 files before this upgrade).

Modified existing files:
- `index.html` — TABGES stylesheet, Engineering Sector navigation item, standalone panel markup and module bootstrap.
- `app.js` — TABGES page title and panel enter/leave lifecycle hook only.
- `sw.js` — new versioned app-shell cache and required TABGES JS/CSS assets.
- `README.md` — adds a current TABGES release/install/limitations banner; historical release notes remain below it.

New files:
- `tabges-building-engine.js`
- `tabges-building-engine.css`
- `test-tabges-building-engine.cjs`
- `TABGES-README.md`
- `INSTALL-TABGES-v103-BN.txt`
- `TABGES-VERSION.txt`
- `TABGES-QA-REPORT.md`
- `TABGES-PATCH-MANIFEST.json`

No pre-existing file was intentionally removed. Existing Engineering Studio, Mansion Studio, Workbench, CAD, structural, BIM, BOQ, earth intelligence and other panels were not rewritten.

## Functional tests

- Focused TABGES regression test: **22 assertions passed**.
- JavaScript syntax check: all top-level application `.js` files checked after integration; see final package QA summary.
- Core integration: standalone nav/page, script/style references, app page title/lifecycle hook, and service-worker cache references checked.
- Project behavior: 100-storey creation, 101-storey rejection, floor-range memory, Bengali and romanised-Bangla input samples, ground-floor allocation, room schedules, roof features, dimensions in imperial-to-metric conversion, revision protection on storey reduction, SVG previews, DXF R12 LINE/TEXT subset, report escaping and validation messages.

## Devil's Advocate findings and mitigations

1. **No secure LLM service in this static site.** The implementation uses a bounded local interpreter and declares its supported command families. Unknown instructions do not mutate the building model. Full unconstrained chat requires a separately hosted secure model endpoint; no API key is embedded.
2. **100 storeys is not a design certification.** The generator creates a floor schedule and schematic concept massing. High-rise structural, wind/seismic, geotechnical, fire/life-safety, MEP and authority checks remain not verified.
3. **Plot is not footprint.** These values are captured separately. Floor area is only displayed after a footprint is explicitly entered; the project does not infer a buildable envelope from plot area.
4. **Floor range context can be destructive if silently reset.** The last selected range is retained for follow-up apartment instructions. Reducing configured storeys is blocked unless the instruction explicitly confirms a reduction.
5. **3D performance on low-memory devices.** Three.js is loaded only when TABGES is opened, WebGL antialiasing is disabled, device pixel ratio is capped, and the static SVG massing fallback is retained.
6. **Export compatibility.** DXF uses a conservative AC1009/R12 LINE/TEXT subset, not DWG, an associative dimension package or construction drawing. Other exports are project JSON, CSV, SVG and HTML review.
7. **Local-only project storage.** The browser's local storage does not cloud-sync. JSON export is provided for backup and transfer.

## Baseline test caveat

Before the TABGES changes, the uploaded archive's existing mixed historical CJS test set produced pre-existing failures, including stale service-worker cache expectations, missing fixture/placeholder paths and tests resolving installer assets outside the extracted project root. These were present before the new panel was added and were not treated as TABGES regressions. The new focused TABGES suite is separately executable from the project root.

## Release decision

**TABGES focused QA: PASS.**
**Source-level integration: PASS.**
**Live browser/WebGL matrix and GitHub Pages deployment: NOT RUN in this environment.**
**Engineering status: CONCEPT / SCHEMATIC / NOT FOR CONSTRUCTION.**
