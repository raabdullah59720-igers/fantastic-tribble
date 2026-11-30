# V85 QA Report — Geometry Runtime + Regression

## Test results
- JavaScript syntax: `node --check` passed for `advanced-workbench.js` and `sw.js`.
- Source-contract test: 15/15 passed.
- Embedded `makeGeometry()` runtime test: all 72 catalogue entries executed in a mocked DOM/WebGL-free runtime.
- Geometry signature uniqueness: Building 32/32, Staircase 20/20, Window 20/20.
- Mesh/line buffers: non-empty, 7-float stride, every numeric value finite.
- Combined composition test: AquaShield Flood-Resistant Tower + Double-Helix Staircase + Bay Window generated together (test fixture: 18,768 mesh vertices; 8,400 line vertices).
- Existing HTML: 1,772 IDs, same order as V84.1, zero duplicates.
- Layout: no DOM panel added; CSS files not modified; existing mount script ID preserved.
- V84.1 accuracy and Site Assessment modules remain unmodified.
- Rollback: SHA-256 of all three rollback files exactly matches V84.1 baseline.
- Service Worker: cache version rotated; no new runtime asset required.

## Run the included tests
From the extracted package root:

```bash
node QA/test-v85-design-geometry.cjs REPLACE_IN_PROJECT_ROOT/advanced-workbench.js
node QA/test-v85-live-geometry.cjs REPLACE_IN_PROJECT_ROOT/advanced-workbench.js
```

## Limitations
This runtime test executes the actual embedded `makeGeometry()` source and verifies its generated geometry buffers, but it does not run a real browser GPU or prove pixel-perfect rendering on the user's machine. GitHub Pages visual acceptance testing remains necessary after installation. The source catalogue has names/typology without full CAD drawings, dimensions, connections, or material data; the outputs are parametric schematic interpretations, not exact source drawing reproductions or construction-ready, code-certified designs. Stair/window visual types do not establish compliance with egress, headroom, guardrail, structural support, glass/anchor, wind, water, thermal or acoustic requirements.
