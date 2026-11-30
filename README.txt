TERRAVEX — ANNOTATION OVERLAP BUG FIX R3
=========================================

BASELINE
--------
R3 is an incremental correction to the supplied R2 package and the uploaded
TERRAVEX-ANNOTATED-3D-MASSING-REVIEW-R12 drawing.

R3 SPECIFIC CORRECTIONS
-----------------------
1. Moves the 3D title clear of the right-side vertical dimension extension.
2. Moves the AutoCAD R12 / AC1009 metadata line above the drawing area, clear
   of the upper horizontal dimension line.
3. Moves the design-dimension and layout-note rows to preserve vertical spacing.
4. Rotates the footprint-Y label parallel to its dimension line instead of
   allowing a horizontal label to cross the line.
5. Moves the catalog detail and component labels below the ground-level callout.
6. Updates the 2D plan header spacing as well as the 3D massing export path.
7. Bumps the application cache references to advanced-workbench v79 and
   service-worker shell v80.

FILES IN THIS PACKAGE
---------------------
- advanced-workbench.js (updated exporter placement logic)
- engineering-automation-orchestrator.js (R2 report layout and repeat-export cleanup)
- index.html (cache-busting reference updated)
- sw.js (cache bumped)
- TERRAVEX-ANNOTATED-3D-MASSING-REVIEW-R12-FIXED-R3.dxf (corrected drawing)
- TERRAVEX_ANNOTATION_OVERLAP_BUGFIX_R3.patch (source diff from R2)
- TERRAVEX_ANNOTATION_OVERLAP_R3_PREVIEW.png (rendered review image)
- VALIDATION.json (automated DXF checks)
- README.txt

INSTALLATION
------------
1. Back up your current GitHub repository.
2. Replace the same four app files at the repository root.
3. Commit and push the changes.
4. Hard refresh the deployed app (Ctrl+Shift+R). If stale assets remain,
   unregister the prior service worker and reload.
5. Export a new 3D massing DXF and inspect it.
6. Open the supplied FIXED-R3 DXF to inspect the already-uploaded drawing.

VALIDATION
----------
- JavaScript syntax checks are run for the modified files.
- DXF is reopened with an R12/AC1009 parser.
- Entity counts and text extents are checked.
- Automated text-text and text-line collision screening is performed on
  model-space annotation bounding boxes.

LIMITATIONS
-----------
This is not AutoCAD 2007 GUI acceptance testing. CAD font substitution, text
style metrics and display scaling can vary by installation. Open the supplied
DXF in AutoCAD 2007 and confirm visually before using it in a project.
Some old review issue strings were already truncated in the original DXF;
missing text cannot be restored from the drawing. Future app exports use the
updated exporter and are not subject to the former 140-character truncation.

The drawing remains conceptual and is not for construction or professional
approval.
