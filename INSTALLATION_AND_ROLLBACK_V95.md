# TERRAVEX v95 — Installation & Rollback

## Prerequisites
The target repository must already be installed through v94. The installer validates the v90, v91, v91.1, v92, v93 and v94 module files, v94 index references, Workbench host, and v94 service-worker cache/precache markers before writing any project files.

## Recommended installation (Windows PowerShell)
1. Download and extract `TERRAVEX_V95_DESIGN_INTELLIGENCE_AUTOMATED_OPTIMIZATION_PATCH_ONLY.zip`.
2. Back up/commit the current repository or create a Git branch.
3. Open PowerShell in the extracted patch folder.
4. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v95.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

The installer:
- Validates v90–v94 prerequisite assets and v94 integration markers.
- Backs up `index.html` and `sw.js` into a timestamped `.terravex-v95-backup-*` folder.
- Copies `engineering-design-optimization-v95.js` and `.css` to the repository root.
- Adds the v95 CSS reference after the v94 CSS reference and the v95 deferred script after the v94 script reference.
- Advances the service-worker cache to `terravex-apex-shell-v95-design-intelligence-optimization` and adds both v95 assets to the shell precache list.

The installer is intended to be idempotent: re-running it does not duplicate the v95 references or precache entries, though it creates a fresh backup folder each time.

## Manual installation
If PowerShell is unavailable:

1. Copy `engineering-design-optimization-v95.js` and `engineering-design-optimization-v95.css` into the existing TerraVex repository root.
2. In `index.html`, add after the v94 Copilot stylesheet reference:

```html
<link rel="stylesheet" href="engineering-design-optimization-v95.css?v=95">
```

3. Add after the v94 Copilot script reference:

```html
<script src="engineering-design-optimization-v95.js?v=95" defer></script>
```

4. In `sw.js`, change the v94 cache name to:

```js
const CACHE_NAME = 'terravex-apex-shell-v95-design-intelligence-optimization';
```

5. Add these entries inside `REQUIRED_SHELL`:

```js
"./engineering-design-optimization-v95.js",
"./engineering-design-optimization-v95.css",
```

6. Commit `index.html`, `sw.js` and both v95 assets to the same GitHub Pages branch.

Do not upload the ZIP file itself expecting GitHub Pages to extract/install it. Extract the patch and copy its files into the matching repository root.

## Verify after deployment
1. Wait for the existing GitHub Pages workflow to deploy, then hard-refresh (`Ctrl + Shift + R`).
2. Open **Engineering Sector → AI Engineering Workbench**.
3. Scroll below the v94 Copilot panel to **Advanced Design Intelligence & Automated Engineering Optimization**.
4. Open v92 and confirm the active model's inputs are valid. The v92 panel normally loads an illustrative reference demo; replace its values with project-verified inputs before relying on results.
5. Enter the required project-specific deflection ratio and allowable elastic-stress threshold in v95.
6. Run the Design Health Check and Baseline Analysis.
7. Evaluate a custom scenario, then run the discrete optimization sweep.
8. Confirm the comparison table, risk register and progress status; export HTML, JSON and CSV.
9. Change a v92 input or one of the v95 criteria and verify that previous comparison/optimization results are invalidated before new analysis.

## Rollback
Preferred rollback: revert the Git commit that introduced v95.

Manual rollback:
- Restore backed-up `index.html` and `sw.js` from `.terravex-v95-backup-*`.
- Remove `engineering-design-optimization-v95.js` and `engineering-design-optimization-v95.css` if they did not exist before the upgrade.
- Hard-refresh the app. If the old shell remains cached, unregister the TerraVex service worker in browser site settings and reload so the restored worker can register.

## Data retention
The v95 module does not modify the v92 baseline model. Scenario and optimization results are held in browser memory for the current session; download the JSON/HTML/CSV files to preserve them. The optimizer creates cloned parameter variants and reports them as alternatives, not as approved replacements.
