# Autodesk DXF / DWG Compatibility Note — v143

## v143 primary drawing
- Format: ASCII DXF, AutoCAD Release 12 / AC1009.
- Units: `$INSUNITS = 6` (metres).
- Model space: one combined file; 2D floor plan is arranged on the left and 3D massing on the right.
- Layer prefixes: `P2D_` = 2D plan; `M3D_` = 3D massing; `TVX_MASTER_GUIDE` = notes.
- Entities: LINE, POLYLINE, TEXT and 3DFACE. 3D is a faceted massing shell, not ACIS solid/BIM/IFC.
- View: initial top view, extents set; use SW Isometric / 3DORBIT to inspect 3D.

## Which Autodesk product to use
1. **AutoCAD desktop**: open the DXF directly. For editing in AutoCAD Web, open it in desktop AutoCAD and use `SAVEAS` to DWG.
2. **Autodesk Viewer**: official supported-file list includes DXF, suitable for browser viewing.
3. **AutoCAD Web App**: Autodesk Support's help article dated 14 April 2026 states DXF opens view-only and cannot be edited in AutoCAD Web; DWG conversion is needed to edit.

Official references:
- Autodesk Help, “Unable to edit DXF file in AutoCAD Web App”, updated 14 April 2026: https://help.autodesk.com/view/ACADWEB/ENU/?caas=caas/sfdcarticles/sfdcarticles/Unable-to-edit-DXF-file-in-AutoCAD-Web.html
- Autodesk Viewer, “Supported File Types”: https://help.autodesk.com/cloudhelp/ENU/ADSKVIEWER-Help/files/ADSKVIEWER_Help_SupportedFileTypes_html.html

## Performance decisions
- One primary combined master rather than two separate downloads.
- R12 entities for broad DXF compatibility.
- Repeated 3D floor-grid overlay removed from the master to reduce entity count; original 2D grid and source model/evidence remain in the field package.
- One text style and bounded extents / initial viewport.
- Optional floor/discipline/rebar drawings stay in `08-SPECIALIST-REFERENCE-CAD` when their source APIs return valid artifacts. They are reference deliverables, not duplicate primary plan/massing downloads.

## Limitations
Parser validation cannot simulate every AutoCAD release, display driver, proxy configuration, or Autodesk Viewer translation. This package was not manually opened in a native desktop AutoCAD installation during QA. If any CAD client still rejects the drawing, report its product name/version and error message; do not rename the DXF to `.dwg` because that does not convert the file format.
