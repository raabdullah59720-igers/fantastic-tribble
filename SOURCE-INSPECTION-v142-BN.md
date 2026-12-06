# Source Inspection Notes — v142

Inspected supplied source: `fantastic-tribble-main (21).zip`, plus the v140 companion patch and v141 Section 01 / Output Pack reliability patch. Final v142 integrates seven root replacements. Inspected `advanced-workbench.js`, `index.html`, `sw.js`, `footprint-geometry-library-v128.js`, `footprint-design-studio-v134.js`, `building-floor-coordination-v111.js`, `architecture-form-studio.js`, footprint geometry and live-3D integration, and existing `engineering-output-command-center-v138.js` integration.

Important functions examined:

- `calculateScenario()`, `applyAutoAssumptions()`, `collect()`
- `getPlanLayout()`, `getUnifiedProjectModel()`, `getUnifiedModelStatus()`
- `buildPlanDxf()`, `buildDxf()`, `dxfR12Header()`, `dxfR12LayerTable()`
- `exportPlanDxf()`, `exportDxf()`
- `renderUnifiedBuildingView()`, `viewBuilding()`, `renderCompositionView()`
- `section01ModelStatus()`, `generateComposition()`, `selectedPack()`

The canonical CAD exports now use one model snapshot and revision. Existing public geometry `sitePoints` remains in its original coordinate representation for compatibility; normalized `siteBoundaryPoints` / `footprintPoints` are shared by the unified preview and CAD pipeline.
