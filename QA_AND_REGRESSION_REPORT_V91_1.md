# TERRAVEX v91.1 — QA & Regression Report

## Release scope
Two independent live 3D monitors have been added to the existing v91 workbench. The full model monitor and clash-pair monitor use separate canvas elements and independent camera/section state, but read the same v90 solid geometry and v91 issue report.

## Deterministic tests executed

| Check | Result | Evidence |
|---|---|---|
| Independent monitor JS syntax | PASS | `node --check engineering-independent-3d-monitors-v91-1.js` |
| Installer static markers | PASS | `node test-v91-1-installer.cjs` |
| Pure 3D projection/section tests | PASS | `test-independent-3d-monitors-v91-1.cjs` |
| Two-canvas mock mount test | PASS | Same test file |
| Full model viewport render path | PASS | Mocked v90 current prism mesh rendered to Monitor A canvas |
| Clash-pair viewport render path | PASS | Mocked v91 issue pair rendered to Monitor B canvas |
| Independent camera projection state | PASS | Model orthographic setting does not modify clash projection state |
| Independent section state | PASS | Model and clash section enable/Z values remain separate |
| Issue selection / pair isolation | PASS | Selected issue resolves Object A and Object B in separate canvas |
| 2D CAD → full-model object selection | PASS | CAD path selection updates the selected linked solid in Monitor A |
| Clash issue clear/reselect | PASS | Monitor B clears the selected pair and can reselect a new issue |
| ZIP integrity | PASS | Package `ZipFile.testzip()` returned no errors |
| Payload checksum verification | PASS | All `SHA256SUMS_V91_1.txt` entries verified |
| Real browser interaction | NOT VERIFIED | The tests use deterministic mocked canvas/document surfaces, not a deployed browser session |
| Windows PowerShell installer execution | NOT VERIFIED | PowerShell was not available in this execution environment; installer markers and replacement logic were statically reviewed |
| GitHub Pages deployment | NOT VERIFIED | No repository deployment was performed |

## Monitor behavior

### Monitor A — LIVE 3D MODEL MONITOR
- Renders all current, visible v90 solid meshes.
- Object selector can isolate one current solid; object chips show the register.
- Canvas click selects a solid and dispatches the source-path selection event to the CAD workbench.
- Independent perspective/orthographic mode, orbit, pan, zoom, wireframe, section Z/mode, reset, fit and full-screen controls.

### Monitor B — LIVE 3D CLASH VISUALIZATION MONITOR
- Reads the v91 clash report and selected issue.
- Renders only the pair that belongs to the selected issue.
- Object A is orange; Object B is cyan; their AABBs are outlined over the actual mesh rendering.
- Independent perspective/orthographic mode, orbit, pan, zoom, wireframe, section Z/mode, reset, fit and full-screen controls.
- Pair report selection is synchronized from the existing v91 issue register and the new issue selector.

## Safety and performance boundaries
- Both monitors render only current visible v90-generated prism meshes; this patch does not add IFC/IFC4, Revit, arbitrary B-rep or MEP model import.
- The render pass has a 30,000 triangle cap per viewport. If reached, the viewport reports that the rendering was limited; it does not claim every triangle is shown.
- Section clipping is an open cutaway; no cap surface is generated.
- The clash monitor shows selected v91 issues and their object pair. The box outlines are not an exact collision volume or intersection curve.
- The monitors are interactive Canvas 2D renderers projecting real 3D triangles; they are separate live 3D visual monitors but are not a GPU/WebGL B-rep CAD kernel.
- Changing a model invalidates the v91 report through v91's existing model signature logic; clash screening must be rerun.
- No structural adequacy, design code compliance, constructability or construction approval is claimed.

## Release decision
**Code-level and mocked monitor QA: PASS. Live browser and deployment acceptance: PENDING.** Use the acceptance workflow in `INSTALLATION_AND_ROLLBACK_V91_1.md` after applying the patch to a backed-up v90+v91 TerraVex repository.
