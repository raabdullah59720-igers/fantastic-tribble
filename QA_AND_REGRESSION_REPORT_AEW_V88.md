# TERRAVEX AI Engineering Workbench v88 — QA & Regression Report

## Scope reviewed

Source archive: `fantastic-tribble-main (14).zip` (240 files, approximately 23.2 MB compressed). The upgrade was integrated into the supplied source tree; the original application was not repackaged in the patch ZIP.

## Results

| Check | Result | Evidence / boundary |
|---|---|---|
| `app.js` syntax | PASS | `node --check` |
| `engineering-project-workspace.js` syntax | PASS | `node --check` |
| `engineering-ai-workbench.js` syntax | PASS | `node --check` |
| `sw.js` syntax | PASS | `node --check` |
| Workbench integration harness | PASS | `node test-engineering-ai-workbench.cjs`; mocked source snapshot and canvas context |
| 2D monitor drawing calls | PASS | Harness confirms source paths issue canvas strokes |
| 3D coordinate monitor drawing calls | PASS | Harness confirms source coordinate paths render and planar status is explicit |
| Review monitor wiring | PASS | Harness invokes project review and checks engineering / geometry QA / take-off outputs |
| SVG / OBJ / HTML / JSON export controls | PASS | Harness invokes each control and confirms expected download names |
| Print / Save PDF action | PASS | Harness confirms a print window is opened; actual OS/browser PDF output not tested |
| HTML duplicate IDs | PASS | 1,809 IDs scanned; zero duplicates |
| Referenced local script / stylesheet assets | PASS | Zero missing local references in `index.html` |
| Service-worker precache | PASS | New CSS and JS are listed in `REQUIRED_SHELL`; cache namespace v88 |
| Existing app browser regression | NOT VERIFIED | No real browser automation / GitHub Pages deployment was available in this run |

## Integration test output

`TERRAVEX AI WORKBENCH TESTS: PASS`

The harness used a representative sample geometry object with two crossing LINE paths and a closed LWPOLYLINE. It verified the UI wiring and that the canvas drawing functions were called. This is a deterministic mock test, not a substitute for opening the deployed app in Chrome with real user files.

## Existing legacy QA note

The archived `QA-static-integration.cjs` contains hard-coded expectations for an earlier V83 Engineering Studio implementation. When run against this supplied source tree, it fails on an obsolete expected function signature (`activeVisualDesign`) after its first two checks pass. This legacy suite is not a valid acceptance test for the v88 workbench patch and was not modified as part of this upgrade.

## Engineering capability boundary

1. **AI:** No generative-AI inference backend is connected. “AI-Assisted” is the requested product label; this patch currently provides deterministic local parsing and bounded rules-based checks.
2. **2D:** Actual source-derived drawing preview is currently based on the existing parser's supported ASCII DXF entities. Unsupported entities, blocks/INSERT references, XREFs, binary DXF and advanced CAD constructs may be omitted or rejected by the underlying parser.
3. **3D:** The new monitor projects actual parsed XYZ path coordinates into an interactive 3D wireframe view. It does not create solid BIM objects. A source with zero Z range remains planar.
4. **IFC:** Existing parser reads entity inventory only; no IFC solid geometry is rendered by this patch.
5. **DWG / Revit / PDF:** No new native geometry/content parser was added. Such files may be retained as source evidence but do not become editable geometry automatically.
6. **Clash:** The new check screens a bounded sample of 2D XY segment crossings. It is not a full 3D clash solver and cannot decide whether crossings are design errors.
7. **BOQ:** Length and closed-path area are geometry take-off values in declared drawing units. They are not material quantities, reinforcement quantities, or priced BOQ.
8. **Reports:** HTML report includes source register, geometry summary, 2D and 3D SVG previews, geometry QA, take-off and limitations. PDF is produced through the browser's Print → Save as PDF workflow.
9. **Safety:** No output is construction-approved, code-certified, or a substitute for qualified professional checking.

## Performance / regression risks

- Large DXF files can still consume substantial browser memory; the underlying workspace limits remain in force.
- The 2D intersection screen is capped at 1,400 sampled segments and up to 100 candidate crossings to bound quadratic work.
- The panel shares the existing workspace file session and parser API to avoid duplicate state. Clearing the new panel session also clears the original workspace's shared file session.
- Real deployment, mobile browser rendering, GPU-specific behaviour, and cache update timing remain to be verified on the target GitHub Pages URL.

## Release verdict

**PATCH BUILD: PASS for static integration and mocked functional harness.**

**BROWSER / DEPLOYMENT: NOT VERIFIED.** Run the installation checklist with a small ASCII DXF and verify the original Engineering Studio and Workspace after deployment before relying on the release.
