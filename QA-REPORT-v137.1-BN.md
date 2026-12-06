# QA Report — TERRAVEX v137.1

## Automated results

| Test group | Result |
|---|---:|
| Footprint × Building Concept profile binding + 2D plan-fit + DXF integration | **1,048 / 1,048 PASS** |
| v137.1 rapid state coordinator tests | **26 / 26 PASS** |
| v132 footprint visual fidelity regression | **43 / 43 PASS** |
| v132 UI event-path regression | **6 / 6 PASS** |
| v133 geometry library / validation assertions | **222 assertions PASS** |
| Service Worker required shell assets | **152 / 152 present** |
| HTML IDs | **2,081 IDs; 2,081 unique; 0 duplicates** |
| JavaScript syntax | `advanced-workbench.js`, `footprint-concept-integration-v137.js`, `sw.js` — PASS |

### 1,048 test composition
- 528 concept geometry cases across 42 footprint modes and 32 Building Concepts using all concepts on representative concave and regular shapes, plus selected representative concepts on the other shapes.
- 504 additional category placement cases: roof, foundation, retaining, staircase, window, balcony, door, interior partitions, site, core, HVAC/system and frame across all 42 footprint modes.
- 16 DXF export checks for concave L/U/H/C footprints, including roof/foundation polygon boundary layers and 2D/3D DXF generation.

## Root causes addressed
1. Extended footprint mode previously disabled the old bbox archetypes (to avoid them covering notches) but lacked footprint-conforming replacement concept geometry. v137.1 adds profile-specific geometry tied to the current footprint.
2. Several delayed selection/render bridges could race; preview and committed record precedence differed. v137.1 adds a final latest-selection coordinator and fail-closed comparison.
3. 2D plan roof/foundation and some stair/core/site/system overlays used the footprint bounding rectangle/centre. v137.1 uses the true polygon boundary and safe interior placement, with omission warnings when a feature cannot fit.

## Test limitations
- Automated monitor harness reports `2.5d-fallback`; it does **not** verify native WebGL GPU pixel output or a live GitHub Pages browser session.
- The 1,048 assertions verify geometry/model logic and generated 2D/3D DXF strings, not a full visual AutoCAD/Revit round-trip.
- The 36 footprint library geometry and all selected concept profiles are conceptual/model geometry; no FEM, wind/seismic member design, geotechnical design, MEP/fire code validation, or statutory approval is established.
- The v136 index already had references to several assets outside the supplied source/patch tree (including the v113 computational-design files, v123 storm-to-fusion files, and some LEGAL files). Those are pre-existing references; v137.1 does not introduce them, remove them, or fabricate substitute files. The v137.1 Service Worker required-shell list itself was checked at 152/152 available against the combined source and v134–v137.1 stack.

## Acceptance statement
Code-level selection synchronization, footprint-conforming 3D concept profile generation, 2D plan placement fit and DXF integration tests passed. Native GPU rendering and live deployment remain pending browser-side verification.
