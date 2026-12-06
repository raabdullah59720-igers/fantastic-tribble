# QA Report — TERRAVEX APEX v138

**Release:** v138.0.0  
**Source:** `fantastic-tribble-main (20).zip`  
**Integrated app baseline:** v137.1 `index.html` + `sw.js` এবং v134–v137.1 overlay files  
**Package scope:** upgrade-only; replaces `index.html` / `sw.js`, adds 3 runtime files.

## A. New v138 tests

| Test area | Result |
|---|---:|
| Standard / Advanced output orchestration integration harness | 20 assertions PASS |
| Preflight API | 7 checks exercised |
| Standard mock output | ১৪টি primary artifacts; ১৬টি ZIP entries including manifest/readme |
| Advanced mock output | ৩৪টি primary artifacts; ৩৬টি ZIP entries including manifest/readme |
| Advanced output gap assertions | 8 core discipline gaps present |
| Same-revision cache reuse | PASS; CAD builder is not called again for same mode/fingerprint |
| Solver revision alters fingerprint | PASS |
| Saved audit is read without calling `runStudioNow()` | PASS |
| Worker ZIP build / progress / nested path / traversal rejection | PASS |
| Static panel, runtime references, cache version, fingerprint and size guard | 11/11 PASS |

The output harness uses mock module APIs. It proves orchestration, file assembly, cache invalidation and ZIP mechanics—not the quality of a live user project drawing.

## B. Existing relevant regression tests

| Test | Result |
|---|---:|
| v137 state coordinator | 26/26 PASS |
| v137 footprint × building concept binding / floor-category geometry / DXF integration | 1,048/1,048 PASS (2.5D fallback harness) |
| v132 footprint visual fidelity | 43/43 PASS (2.5D fallback harness) |
| v132 UI event path | 6/6 PASS (2.5D fallback harness) |
| Engineering depth system | 32 assertions PASS |
| v93 BOQ/BBS/construction documentation | 15/15 PASS |

## C. Static, cache and syntax audit

- `engineering-output-command-center-v138.js`: `node --check` PASS.
- `engineering-output-zip-worker-v138.js`: `node --check` PASS.
- Updated `sw.js`: `node --check` PASS.
- HTML structural parser: 2,092 IDs; zero duplicate IDs.
- Output Command Center: one unique mount; Standard / Advanced / Preflight / Cancel controls present.
- New CSS parse: 36 rules; zero parse errors.
- Service Worker `REQUIRED_SHELL`: 155 assets resolved across the source baseline and the v134–v138 installed overlays.
- ZIP QA files: Python `zipfile.testzip()` PASS; nested archive paths retained.
- Worker rejects `../` traversal path.

## D. Known pre-existing source warnings (not introduced by v138)

The merged source/overlay inventory does not contain several files referenced by the inherited HTML / optional cache list:

- `engineering-computational-design-accuracy-core-v113.js` and `.css`
- `storm-to-fusion-research-chamber-v123.js` and `.css`
- Seven optional `LEGAL/*.md` files named in the source service worker

These files were not fabricated or added by this patch. The 155 mandatory Service Worker shell assets are present, but the missing legacy direct references should be reconciled separately against the user's actual deployed repository.

Legacy harness outcomes:

- `test-model-output-accuracy-v116.cjs` fails the pre-existing `each floor must receive zone/core/corridor geometry` assertion with the current advanced-workbench file from v137.1. v138 does not alter that model generator.
- `test-engineering-automation-orchestrator.cjs` includes stale v74 API / v75 cache expectations while the source orchestrator is v76; its old DXF `NOTES` annotation assertion also fails. Not a v138 regression.
- `test-reinforcement-auto-generation.cjs` expects old v69.2 API string while current source reports v69.5. Harness is stale.

## E. Validation boundaries

Not run / not certified:

- Live GitHub Pages deployment.
- Native Chrome/Edge GPU/WebGL pixel acceptance.
- Native AutoCAD / Revit open-save-round-trip.
- Actual project drawing geometry/dimension quality for a user-entered model.
- Browser performance benchmark on 4 GB RAM physical laptop.
- Structural FEM, geotechnical, MEP/fire code review, clash-free sign-off or AFC approval.

## F. Release interpretation

v138 is a **revision-consistent output orchestration and packaging upgrade**. It improves repeat-output speed and responsiveness using staged existing builders, in-memory same-revision cache, Web Worker ZIP assembly and explicit gap registers. It does not replace or certify the engineering discipline design engines.
