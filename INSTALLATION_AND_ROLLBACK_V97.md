# TERRAVEX v97 — Installation & Rollback

## Prerequisites

Install the prior TerraVex patches through **v96** first: v90, v91, v91.1, v92, v93, v94, v95 and v96.

The target repository must contain:
- `index.html` with the `page-aecworkbench` host and v96 stylesheet/script references;
- `sw.js` with the v96 cache generation and v96 shell asset entries;
- `engineering-structural-analysis-engine-v92.js`;
- `engineering-material-section-intelligence-v96.js` and `.css`.

The installer checks these prerequisites before modifying project files.

## Install

1. Make a full project backup or create a Git branch.
2. Extract this patch ZIP into a local folder.
3. Open Windows PowerShell in the extracted folder.
4. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v97.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

5. The installer creates a timestamped `.terravex-v97-backup-*` folder containing the prior `index.html`, `sw.js`, and any pre-existing v97 assets.
6. It adds the v97 CSS/JS references after the v96 references, advances the service-worker cache generation, precaches both new assets, and copies the v97 runtime files.
7. Commit/push the changed `index.html`, `sw.js`, `engineering-steel-design-verification-v97.js`, and `engineering-steel-design-verification-v97.css` to the same GitHub Pages branch.
8. Hard-refresh the deployed application. Navigate to the existing AI Engineering Workbench and scroll to the new v97 steel design section.

Do not upload the ZIP itself into the repository expecting GitHub Pages to unpack and install it. Extract the patch and copy/apply its contents.

## First acceptance check

1. Run a supported v92 frame model and confirm the solver produces a current result report.
2. Assign a section/material to a member through v96.
3. Select the same member in v97.
4. Enter the code/product-standard Fy flange and Fy web values in MPa. Do not copy v96 reference Fy blindly.
5. Enter Kx/Ky and other requested restraint/geometry inputs from the verified design basis.
6. For AISC, confirm only the member shape/compactness/rolled-section applicability checkboxes that are actually true.
7. Tick the general applicability confirmation only after checking the code edition, load combinations, material certificate/product standard, section record and restraints.
8. Run the limited checks and inspect every individual status, utilization, calculation details and omitted-limit warning.
9. Export HTML/JSON, or Print/Save PDF.

The test beam values in the QA report are software benchmarks only, not a design recommendation.

## Rollback

Preferred: revert the commit that installed v97.

Manual:
1. Restore `index.html` and `sw.js` from the timestamped backup folder.
2. Restore the prior v97 JS/CSS files from the backup folder if they existed before; otherwise remove `engineering-steel-design-verification-v97.js` and `engineering-steel-design-verification-v97.css`.
3. Hard-refresh the site. If the browser keeps an old app shell, unregister the TerraVex service worker in the browser's site settings and reload so the restored service worker can register.

No earlier v92/v96 files are deleted or overwritten by this patch.
