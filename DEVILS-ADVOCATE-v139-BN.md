# Devil's Advocate Review — v139

## Identified root causes addressed
- **Shape-library split:** the selector contained six legacy geometries while the v128 geometry library/catalogue contained only the 36 additional forms. The v134 editor therefore did not treat the six original forms as first-class catalogue geometries. The six are now included in the same catalogue and `isExtended` pathway.
- **Unit-square validation edge case:** rectangle/square normalize to an area factor of exactly 1.0, but the previous validator required area strictly below 1.0. They are now accepted at the upper boundary with a small numeric tolerance.
- **DXF initial view and units:** the primary R12 exporters did not explicitly declare drawing units; the main engineering exporter also used a fixed 1000-unit VPORT height centred at origin. This can lead to an apparently blank/incorrectly scaled initial view and unit ambiguity. The exporter now writes metric units and calculates the initial viewport from extents.
- **Multi-floor room-aware DXF:** its independent exporter already derived viewport extents, but did not declare insertion units/metric measurement. Those header values are now included.

## Devil's-advocate limits
- DXF R12 is intentionally conservative. It is not a DWG file and does not carry all modern CAD features, parametric constraints, BIM families, or native dimension objects.
- A 3D DXF may open in a top or axonometric view depending on the target application. Users may need Zoom Extents and Orbit/3D View.
- AutoCAD, AutoCAD LT, Autodesk Viewer, and third-party CAD readers differ in their handling of legacy DXF styles, text fonts, and 3D faces. This runtime cannot launch licensed Autodesk desktop software, so manual opening in the user's target version remains a required acceptance test.
- No full geometry-engine rewrite or structural solver upgrade was performed. Existing schematic zoning, concept assumptions, and discipline limitations remain.
- The source has a legacy DXF test harness that fails before assertions because its mocked `window` lacks `addEventListener`; this is a harness setup failure, not a v139 runtime result. A separate v139 geometry/export-static test was added.

## Release recommendation
Install as a controlled patch over the supplied (21) baseline. Verify at least one simple rectangle, one concave shape (L/U), one curved shape (circle/ellipse), and one regular polygon in both 2D and 3D DXF. Do not use outputs as construction documents without independent professional review.
