# TERRAVEX v161.0.0 — Selected Design Persistent Output Centre Fix

## What this patch repairs

The uploaded source has two concrete blockers in the Persistent Output Centre:

1. `engineering-output-command-center-v143.js` includes the dock's 2D/3D DXF buttons and the selected-design PDF-catalog DXF buttons in its `suppressDuplicateCadDownloads()` list. It sets those nodes to `disabled`, `hidden` and `aria-hidden`. The same script observes the dynamic selected-design output container and hides its DXF controls again after they are rendered.
2. The Design Composer's `selected` design and composition basket are closure-local runtime state in `advanced-workbench.js`. The selected design is exposed through `window.TERRAVEX_ACTIVE_CATALOG_DESIGN`, but that global is not persistent. After a browser reload, the composer starts with `selected=null`; the dock consequently displays `Awaiting composed design` and its exports remain disabled.

The upgrade preserves the existing Design Composer and existing DXF, report and Field Package generators. It makes the dedicated DXF controls visible, persists only design component IDs with a project-input fingerprint, safely restores a matching design after Section 01 is ready, and adds a dedicated Complete Field Package action to the same output centre.

## Files

### REPLACE
- `index.html` — adds the output status/inventory, a Complete Field Package action, the v161 CSS/runtime links and a release marker.
- `sw.js` — advances the shell cache to v201 and precaches the v161 assets.
- `engineering-output-command-center-v143.js` — keeps hiding older duplicate quick-export controls but no longer hides the dedicated Persistent Output Centre or selected-design CAD buttons.
- `engineering-field-delivery-v143.css` — removes CSS rules that were hiding those same dedicated DXF buttons.

### ADD
- `selected-design-persistent-output-v161.js` — project-scoped selected-design persistence, safe restore, output readiness/inventory and Field Package action.
- `selected-design-persistent-output-v161.css` — responsive output action layout and readiness indicators.
- `QA/` — focused source tests, Chromium browser test, safe preflight and release report.

The large existing `advanced-workbench.js`, Design Composer and DXF/report generation engines are not replaced. The existing APIs are reused.

## Install

1. Make a Git backup branch or backup the repository.
2. Extract this ZIP and copy its root files to the repository root, keeping their names and paths.
3. Run the preflight against the target repository:

   ```bash
   node QA/preflight-v161.cjs /path/to/your/repository
   ```

4. Continue only if it prints `PREFLIGHT: PASS`. `MERGE REQUIRED` means your entrypoint or one of the target replacement files is customized or differs from the supported uploaded baseline. Do not force overwrite it.
5. Upload/commit the listed root files and the two v161 runtime assets. Push/deploy the repository using the existing GitHub Pages workflow.
6. After the deployment completes, hard-refresh once (`Ctrl+Shift+R`). The service worker cache is v201. Do not clear Local Storage or IndexedDB.

Uploading a ZIP directly to GitHub does not deploy it: extract the archive and place the files at the repository-relative paths shown in the manifest.

## Use

1. Open Engineering Workbench and calculate a valid current Section 01 model.
2. Compose one or more categories in the Design Composer and press **Generate Output Pack**.
3. The Persistent Output Centre will show the selected design, status and output availability.
4. Use the four actions in that subpanel:
   - Download 2D DXF CAD.
   - Download 3D DXF CAD.
   - Download Complete Engineering Report · HTML.
   - Download Complete Field Package · ZIP.
5. Reopen/reload the application with the same project inputs. The selected design is restored only after the current Section 01 model is ready and its material-input fingerprint matches.

The Complete Engineering Report button uses the existing full HTML report export. It does not claim to generate a PDF file; the report itself can be printed/saved as PDF from a browser when needed. The Complete Field Package uses the existing v143 ZIP/worker pipeline, including its revision checks and gap register.

For the targeted automated checks, run `QA/run-v161-tests.sh /path/to/full/extracted/repository`. The optional existing Field Package runtime smoke expects the full uploaded source and test harness to be present; it exercises the existing generator and verifies the generated ZIP. The test report distinguishes this fixture generation from a real selected-catalog end-to-end deployment test.

## Persistence and safety behaviour

- Only selection IDs, display name, project-input key, source revision label and timestamps are persisted. The complete project model/report is not copied into the new storage record.
- The project key is a deterministic FNV-1a 32-bit local matching key. It identifies a selection context; it is not a cryptographic integrity hash or proof of engineering correctness.
- Restoration requires a matching project key and a valid, current Section 01 calculation.
- A saved design from another project is not attached to the current project.
- An existing in-session selected design is never overwritten by an automatic restore.
- Clearing the composition removes only the current project's selection record.
- If browser storage is unavailable, current-session design/output functions remain usable and the status reports the persistence limitation.

## Rollback

1. Restore the backed-up `index.html`, `sw.js`, `engineering-output-command-center-v143.js` and `engineering-field-delivery-v143.css`.
2. Remove `selected-design-persistent-output-v161.js` and `.css` if they were not present before installation.
3. Do not delete or clear project data, Local Storage or IndexedDB. The v161 record is a small separate key (`terravex.selected-design-persistent-output.v161`) and is ignored when the v161 runtime is rolled back.
4. Reload the restored application and verify the previous output workflow.

## Limits

- DXF drawing generation remains the existing source engine's implementation; this patch repairs selected-design access and download availability, it does not invent additional discipline calculations.
- The existing 2D/3D DXF are conceptual Section 01 outputs as classified by their current generators. Their engineering suitability must be reviewed by the responsible qualified professionals.
- The report download is HTML. The full Field Package is ZIP and may record unavailable disciplines as gaps/HOLD.
- Live GitHub Pages deployment is not performed by this patch generation; test against the deployed site after upload.
