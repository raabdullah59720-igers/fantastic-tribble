# TERRAVEX v96 — Installation & Rollback

## Prerequisites

This is an incremental patch for a TerraVex project that already has the v90–v95 upgrade chain installed. The installer specifically checks for the v92 Structural Analysis Engine, the v95 Design Optimization assets, the AI Engineering Workbench page, the v95 index references and the v95 service-worker cache marker.

Before installation:
1. Commit or back up the current repository.
2. Confirm the target directory is the TerraVex GitHub Pages project.
3. Extract the v96 patch ZIP to a local folder.

## Recommended installation — Windows PowerShell

Open PowerShell in the extracted patch directory and run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v96.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

The installer validates all prerequisites and patch assets before changing project files. It then:
- Creates a timestamped `.terravex-v96-backup-<timestamp>` directory.
- Backs up `index.html` and `sw.js`.
- Copies `engineering-material-section-intelligence-v96.js` and `.css` into the repository root.
- Adds the v96 CSS and script references to `index.html` after the v95 references.
- Advances the service-worker cache name to `terravex-apex-shell-v96-material-section-intelligence`.
- Adds both v96 assets to the service-worker shell asset list.

It does not repackage or replace the full TerraVex application.

## Manual installation

If you prefer not to run PowerShell:
1. Copy `engineering-material-section-intelligence-v96.js` and `engineering-material-section-intelligence-v96.css` into the repository root.
2. In `index.html`, after the existing v95 stylesheet reference, add:

```html
<link rel="stylesheet" href="engineering-material-section-intelligence-v96.css?v=96">
```

3. After the v95 script reference, add:

```html
<script src="engineering-material-section-intelligence-v96.js?v=96" defer></script>
```

4. In `sw.js`, change the cache name to:

```js
const CACHE_NAME = 'terravex-apex-shell-v96-material-section-intelligence';
```

5. Add these to `REQUIRED_SHELL`:

```js
"./engineering-material-section-intelligence-v96.js",
"./engineering-material-section-intelligence-v96.css",
```

6. Save, commit and push to the same GitHub Pages branch. After deployment, hard-refresh the site (`Ctrl + Shift + R`).

## Verify the panel

1. Open **Engineering Sector → AI Engineering Workbench**.
2. Scroll to **Advanced Engineering Material Intelligence & Section Selection**.
3. Confirm the section library, material library and v92 member list appear.
4. Confirm `W21X44` is labelled `REFERENCE_RECORD_VERIFY_BEFORE_USE`.
5. Generate an idealized I-section with valid dimensions.
6. Select a section/material and apply it to a test v92 frame member only after confirming the assignment prompt.
7. Confirm the v92 solver reruns and the assignment ledger is updated.
8. Try a user-supplied BDT/tonne rate and export the report/CSV/JSON.

## Importing the full AISC section catalogue

The official AISC Shapes Database v16.0 is published as an Excel workbook with U.S. customary and metric data: https://www.aisc.org/aisc/publications/steel-construction-manual/shapes-database-v160/.

This module does not read `.xlsx` files directly. Export the required metric sheet to CSV, map its values to the downloaded `TERRAVEX-v96-SECTION-IMPORT-TEMPLATE.csv` columns, ensure dimensions are in mm, area in mm², section moduli in mm³, inertias in mm⁴ and mass in kg/m, then import the CSV. Independently check every imported record against the workbook; do not mix imperial and SI values.

## Rollback

Preferred method: revert the Git commit that installed v96.

Manual rollback:
1. Restore the backed-up `index.html` and `sw.js` from the `.terravex-v96-backup-<timestamp>` folder.
2. Remove `engineering-material-section-intelligence-v96.js` and `engineering-material-section-intelligence-v96.css` from the repository root.
3. Commit and deploy the rollback.
4. Hard-refresh the application. If stale content remains, unregister the TerraVex service worker through browser site settings and reload.

## Data and assignment recovery
The section/material catalogue and assignment ledger are stored in browser `localStorage` under `terravex.material-section-intelligence.v96`. Export the library JSON and assignment CSV before clearing browser storage or moving to a different browser/device. v96 does not automatically sync this local catalogue across devices.

Applying a section updates active v92 member property fields and launches the v92 solver. Use a test model first. The v96 assignment undo control reverts the last v96 assignment in the current browser session; it is not a general v92 model version-control system.
