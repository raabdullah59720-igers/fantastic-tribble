# TERRAVEX APEX v134 — 36-Shape Footprint Design Studio

এই upgrade-only patch `fantastic-tribble-main (20).zip`-এ থাকা cumulative v128–v133 geometry/monitor stack-এর ওপর **editable Footprint Design Studio** যোগ করে। আলাদা v133 patch overlay করা হয়নি; এই source tree-তেই v133 dependencies আছে। Existing Section 01-এর `03 · Plot / footprint geometry` selector এবং monitor pipeline ব্যবহার করা হয়েছে; নতুন top-level navigation/panel তৈরি করা হয়নি।

## যা যোগ হয়েছে

- 36টি additional v128 geometry-র editable tile library ও search; 6 legacy shape-ও বিদ্যমান selector/editor path-এ থাকে।
- Editable 2D polygon canvas: vertex drag এবং selected vertex-এর normalized X/Y edit।
- Rotation ও independent X/Y scale controls।
- Invalid/self-intersecting/zero-area polygon হলে edit hold; valid triangulation ছাড়া apply নয়।
- একই edited site boundary থেকে Section 01 floor-plan preview এবং বিদ্যমান live 3D monitor refresh।
- Shape identity, vertex count এবং 2D/3D footprint coordinate comparison; mismatch হলে `EDIT HOLD`।
- Vertex-derived area/perimeter/footprint/GFA এবং selected quantity refresh; v133 footprint screening পুনরায় চালানো।
- Edited model থেকে v134-specific 2D/3D DXF export; design JSON import/export।
- Per-shape browser local draft persistence, undo/redo এবং reset।

## Geometry scope and limits

- 36 additional + 6 legacy = 42 selectable geometry profiles; `None` remains no-plot option.
- One closed outer contour, maximum 128 vertices. Internal holes/courtyards and disconnected multi-polygons এই editor-এ নেই।
- এটি 2D footprint-to-concept-massing workflow; full parametric BIM/IFC, 3D FEM, structural member design, diaphragm/foundation analysis, code compliance বা construction approval নয়।
- Structural status `NOT_RUN`; geometric validity structural safety নয়।
- Runtime renderer `NATIVE WEBGL` অথবা `2.5D CANVAS FALLBACK` দেখাতে পারে। Portable QA user's GPU pixels certify করে না।

Install: `INSTALL-UPGRADE-v134-BN.md`  
Rollback: `ROLLBACK-v134-BN.md`  
QA: `QA-REPORT-v134-BN.md`  
Devil's Advocate review: `DEVILS-ADVOCATE-REPORT-v134-BN.md`.
