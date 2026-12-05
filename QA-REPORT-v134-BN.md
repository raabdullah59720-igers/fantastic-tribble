# TERRAVEX APEX v134 — QA & Regression Report

## Source and package basis

- Uploaded source archive: `fantastic-tribble-main (20).zip`.
- Source archive contains the cumulative v128–v133 footprint geometry, renderer, selection bridge, visual repair and engineering screening dependencies. A separate v133 ZIP was not supplied and was not overlaid.
- Patch type: upgrade-only. Replaces `index.html` and `sw.js`; adds the v134 runtime JS/CSS, portable QA runner and documentation.
- No existing top-level panel, navigation item, RUN ALL workflow, Engineering Studio or solver implementation was intentionally removed.

## Test results

| Test suite | Result | What it proves |
|---|---:|---|
| v132 monitor fidelity regression | **43/43 PASS** | Existing selector-to-monitor fallback path; reported engine was `2.5d-fallback`, not native GPU pixels |
| v133 geometry/integration QA | **222 assertions PASS** | 42 footprint options (6 legacy + 36 extended), geometry screening and negative cases |
| v134 design-studio QA | **278 assertions PASS** | 42 shape design cases, vertex edits, area/perimeter, triangulation, concave edit, rotation, X/Y scaling, invalid polygon rejection and `None` guard |
| JS syntax | **PASS** | v134 runtime, service worker, v134 QA runner and existing app entry script passed `node --check` |
| Inline HTML scripts | **2/2 PASS** | Both inline JavaScript blocks parsed successfully |
| Static HTML IDs | **2,081; 0 duplicates** | Existing index source IDs are unique; dynamic v134 panel IDs use a unique `tvxFPV134` prefix |
| Service-worker required shell | **147/147 present** | All mandatory files listed by `REQUIRED_SHELL` exist in the supplied source tree |
| v134 HTML/SW references | **PASS** | v134 JS/CSS links exist and both assets are listed in the service-worker shell |

## v134 implementation

- Adds 36 additional v128 geometry tiles/search inside the existing Section 01 panel; the six legacy shapes remain available through the existing selector/editor path.
- Uses the existing v128 geometry registry, v130 polygon tessellator, v133 engineering screening, Section 01 calculation API and existing live 3D monitor.
- Editable 2D canvas supports vertex dragging and numeric X/Y coordinate editing; rotation and independent X/Y scale are available.
- A polygon must triangulate successfully before application. Self-intersection, zero-area, unsupported vertex count and out-of-range edits are held.
- The same edited `sitePoints` model is sent to the existing floor-plan renderer and live 3D monitor. Apply verifies shape identity, vertex count and coordinate agreement in both views. If these checks fail, v134 reports `EDIT HOLD` rather than marking the design applied.
- Vertex-derived area, perimeter, footprint, GFA and selected quantity fields are recomputed, then v133 footprint screening is rerun.
- The v134-specific DXF export controls use the edited model; JSON import/export, per-shape local persistence, undo/redo and reset are included.

## Pre-existing source-tree findings (not introduced by v134)

- The uploaded baseline `index.html` references four absent local application assets: `engineering-computational-design-accuracy-core-v113.js/.css` and `storm-to-fusion-research-chamber-v123.js/.css`.
- The two absent `storm-to-fusion` assets were moved from mandatory to optional service-worker caching so these unrelated missing files do not prevent installation of the service worker. The referenced assets are not fabricated or included in this patch.
- The missing `engineering-computational-design-accuracy-core-v113.js/.css` references remain unchanged; restore those from the correct upstream project release if that panel is required.
- Several optional `LEGAL/*.md` references are also absent from the uploaded source tree; they were already optional and are not part of this footprint patch.

## Not verified / limitations

- A headless browser run could not be completed in this execution environment; therefore dynamic browser DOM interaction was not certified here.
- Native WebGL GPU pixel rendering, the user's actual Chrome/Edge GPU, published GitHub Pages/PWA activation, and AutoCAD/Revit application-open acceptance were not tested.
- The existing v132 regression used the `2.5d-fallback` engine. v134 can report the actual runtime renderer mode after installation; do not describe fallback as native WebGL.
- Geometry is a single closed outer contour (no courtyard holes or disconnected multi-polygons). DXF outputs are conceptual geometry exchange, not verified parametric BIM/IFC or construction drawings.
- No FEM, structural member, diaphragm, foundation, geotechnical, fire/egress, seismic/wind safety or building-code approval is performed. Structural status remains `NOT_RUN`.

## Acceptance position

**Portable geometry and model-data suites pass.** The patch includes a runtime identity/coordinate gate for the existing 2D and live 3D monitors. User-device GPU rendering and deployed-site acceptance remain pending and must be checked after installation.
