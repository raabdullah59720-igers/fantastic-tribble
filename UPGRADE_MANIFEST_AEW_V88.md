# TERRAVEX AI Engineering Workbench v88 — Upgrade Manifest

## Delivery type
Patch-only upgrade. This package does **not** contain the complete TERRAVEX application.

## Files

| Relative path | Action | Purpose |
|---|---|---|
| `index.html` | MODIFY | Adds a dedicated sidebar navigation entry, independent `page-aecworkbench` page, 2D/3D monitors, review monitors, and asset references. |
| `app.js` | MODIFY | Registers the new page title and calls the workbench lifecycle when the page is opened. |
| `engineering-project-workspace.js` | MODIFY | Adds a narrow `selectFileForWorkbench()` bridge so the new panel can select the same source record without duplicating the parser or forcing the old viewer to render. Existing parser and file intake remain the source of truth. |
| `sw.js` | MODIFY | Bumps the app-shell cache namespace and precaches the new workbench CSS/JS assets. |
| `engineering-ai-workbench.css` | ADD | Independent workbench visual system and responsive layout. |
| `engineering-ai-workbench.js` | ADD | Upload bridge, source selection, source-derived 2D drawing, interactive 3D coordinate wireframe, bounded geometry QA, geometric take-off, and report/export actions. |
| `test-engineering-ai-workbench.cjs` | ADD | Node-based integration harness using a mocked browser canvas and sample parsed DXF data. |
| `QA_AND_REGRESSION_REPORT_AEW_V88.md` | ADD | Test evidence, limitations, and known risks. |
| `INSTALLATION_AND_ROLLBACK_AEW_V88.md` | ADD | GitHub installation and rollback instructions. |
| `SHA256_CHECKSUM_AEW_V88.txt` | ADD | SHA-256 checksums for the patch payload files. |

## Integration design

The new panel has its own navigation entry and independent page/UI. It reuses the existing local Engineering Project Workspace ingestion/parser API so that the application does not maintain two divergent file stores or duplicate a complex parser. Uploaded files are therefore shared with the existing Engineering Project Workspace in the same browser session.

## Supported behavior in this patch

- Source-derived 2D drawing preview from the existing ASCII DXF subset parser.
- Interactive 3D perspective wireframe projection from actual parsed XYZ coordinates. Planar input stays planar; no artificial height/solids are generated.
- SVG export for the 2D source preview.
- OBJ line-wireframe export for parsed source paths; this is not a solid model.
- Bounded 2D XY proper-segment crossing screening, explicitly not full 3D/BIM clash detection.
- Geometry length and closed-path plan-area take-off in source drawing units; not material BOQ or cost.
- HTML final review report with 2D/3D SVG previews; browser Print → Save as PDF; JSON project review export.

## Not implemented / not claimed

- Generative AI inference service.
- Native DWG/Revit extraction.
- Full IFC geometry/property extraction.
- PDF drawing extraction.
- Full 3D/BIM clash detection.
- Material specifications, reinforcement/BBS, market-rate BOQ, or cost estimation.
- General structural, geotechnical, MEP, fire, hydraulic, CFD, or FEM design solver.
- Construction approval or code-compliance certification.
