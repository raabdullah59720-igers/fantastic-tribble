TERRAVEX — ANNOTATION OVERLAP BUG FIX R2
=========================================

SOURCE BASELINE
---------------
Built against the uploaded TERRAVEX main source archive:
fantastic-tribble-main (12).zip

Also corrected the uploaded drawing:
TERRAVEX-ANNOTATED-3D-MASSING-REVIEW-R12 (2).dxf

WHAT WAS CAUSING THE OVERLAP
----------------------------
The uploaded DXF contained 22 Engineering Review TEXT records in the same
model-space X/Y region as the existing design-dimension annotations. Several
were long single-line notes, so they were drawn across the existing dimension
and analysis labels.

WHAT R2 CHANGES
---------------
1. engineering-automation-orchestrator.js
   - Places the Engineering Review in a dedicated framed TVX_REVIEW_REPORT
     layer to the right of the drawing.
   - Wraps long notes into separate readable lines.
   - Removes old generated review records before writing a new report, so
     repeated exports do not keep stacking report text.
   - Does not truncate long review strings at 140 characters in future exports.
   - Splits unusually long unbroken tokens so the output width remains bounded.

2. advanced-workbench.js
   - Moves the concept-title text away from the dimension-annotation line.
   - Gives TOTAL HEIGHT and FLOOR-TO-FLOOR separate callout positions.
   - Places each ground/level label on its own Y row, so labels remain separate
     even when the drawing is viewed in top/plan view.
   - Moves catalog detail/component labels away from the footprint-X callout.

3. index.html
   - Updates script cache-busting references:
       advanced-workbench.js?v=78
       engineering-automation-orchestrator.js?v=76

4. sw.js
   - Bumps the application shell cache to v79 to trigger a fresh cached shell
     and retire the previous version after the new service worker activates.

FIXED DRAWING
-------------
TERRAVEX-ANNOTATED-3D-MASSING-REVIEW-R12-FIXED-R2.dxf

The 22 legacy review text records have been moved into a separate panel and
wrapped into 47 lines. Original model geometry is retained; four additional
LINE entities form the report frame. Some existing annotation positions were
deliberately adjusted as listed above.

IMPORTANT SOURCE-LIMITATION
---------------------------
Some review strings in the uploaded DXF were already truncated at 140
characters before this correction. The missing continuation was not present
in the supplied DXF, so it cannot be reconstructed reliably. The updated app
exporter no longer applies that 140-character truncation to future reports.

INSTALLATION
------------
1. Back up the current GitHub repository.
2. Replace these four files in the repository root with the versions in this
   package:
      advanced-workbench.js
      engineering-automation-orchestrator.js
      index.html
      sw.js
3. Commit and push the changes to GitHub Pages.
4. Open the app after deployment and perform a hard refresh (Ctrl+Shift+R).
   If the previous app remains cached, unregister the site's old service
   worker from the browser's site/application storage and reload.
5. Generate a fresh DXF from the app and inspect the new report panel.
6. For the uploaded drawing already affected, open the supplied FIXED-R2.dxf.

VALIDATION PERFORMED
--------------------
- JavaScript syntax check passed for both updated app modules.
- Service-worker JavaScript syntax check passed.
- Fixed DXF reopened successfully as AutoCAD R12 / AC1009.
- 47 report text lines exist on TVX_REVIEW_REPORT.
- No legacy Engineering Review text remains on the old NOTES layer.
- Estimated same-X/Y text bounding-box collision check: zero remaining hits.
- All 1,218 original geometric entities were retained; four report-frame LINE
  entities were added.
- A reference preview was rendered and inspected.

TESTING LIMITATION
------------------
The drawing was parsed and rendered programmatically, but it was not opened
in AutoCAD 2007 in this environment. Review the supplied DXF in your AutoCAD
installation before relying on it for any project purpose.

This is a concept massing/review drawing, not a construction-ready engineering
design or professional approval.
