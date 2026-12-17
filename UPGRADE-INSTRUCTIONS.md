# TERRAVEX Selected Design Output Recovery v164

## Patch deployment
This is a patch-only archive. Its four application replacement files are at the archive root. Back up the current repository before replacing them.

Replace these four files in the GitHub repository root:
1. `index.html`
2. `advanced-workbench.js`
3. `selected-design-persistent-output-v161.js`
4. `sw.js`

Keep every other existing application file unchanged. The existing `selected-design-persistent-output-v161.css` and all CAD/report/ZIP engines remain in place; they are not replaced by this patch.

After commit/deployment, open the hosted app in Chrome/Edge, hard-refresh, and if installed as a PWA fully close and reopen it once so service-worker cache v204 activates.

## Verify in the app
1. Open Engineering Studio.
2. Calculate a valid Section 01 model.
3. Add one or more catalogue entries and press **Generate Output Pack**.
4. Confirm `SELECTED DESIGN · PERSISTENT OUTPUT CENTRE` shows the committed design.
5. Click 2D DXF, 3D DXF and Complete Engineering Report HTML. Each should initiate one download and show its status.
6. Refresh and verify the design is restored for the same project fingerprint.

## Scope and limitations
The output remains the application's existing concept-level CAD/report scope. It does not create structural solver, FEM, code approval, verified survey or construction-ready BIM results that are not supplied by the app.

`QA/` contains the Node static/regression test and the Chromium download report from the isolated browser run. Browser reports record only the flows actually executed.
