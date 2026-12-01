# TERRAVEX v92 — Installation & Rollback

## Prerequisites

This patch targets the TerraVex AI Engineering Workbench after these releases are installed:

- v90 — 3D Solid Modeling & Synchronized Monitors
- v91 — BIM & Advanced 3D Clash Detection
- v91.1 — Independent 3D Model and Clash Monitors

The installer checks for v90/v91/v91.1 files, exact v91.1 asset references, the `page-aecworkbench` host and the expected v91.1 service-worker cache/shell markers. It stops before changing the project if a required marker is missing.

## Installer method (Windows PowerShell)

1. Download the v92 patch ZIP and extract it.
2. Back up your TerraVex repository or create a Git branch.
3. Open PowerShell in the extracted patch directory.
4. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v92.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

The installer checks prerequisites, creates a timestamped backup of `index.html` and `sw.js`, copies the two v92 assets, adds their CSS/script references, changes the service-worker cache generation and adds both files to the service-worker shell list.

The installer writes to the repository root. It does not repackage the application.

## Manual installation

If you do not want to run the installer, first inspect the target v91.1 source and make a backup.

1. Copy `engineering-structural-analysis-engine-v92.js` and `engineering-structural-analysis-engine-v92.css` into the repository root.
2. In `index.html`, add these references adjacent to the v91.1 monitor references:

```html
<link rel="stylesheet" href="engineering-structural-analysis-engine-v92.css?v=92">
<script src="engineering-structural-analysis-engine-v92.js?v=92" defer></script>
```

3. In `sw.js`, change the cache name to:

```js
const CACHE_NAME = 'terravex-apex-shell-v92-structural-analysis-solver';
```

4. Add these entries to the `REQUIRED_SHELL` array:

```js
"./engineering-structural-analysis-engine-v92.js",
"./engineering-structural-analysis-engine-v92.css",
```

5. Keep all existing v90/v91/v91.1 files and features. Do not delete unrelated files.

## GitHub Pages

Commit the copied files to the same repository/branch used by TerraVex GitHub Pages. The ZIP itself is not an installer when uploaded as a repository file; extract and copy its contents first. After Pages deployment, hard-refresh with `Ctrl + Shift + R`. If the old interface persists, inspect/unregister the service worker for the site and reload.

## Rollback

Preferred rollback: revert the Git commit that introduced v92.

Manual rollback:

- Restore the backed-up `index.html` and `sw.js`.
- Remove `engineering-structural-analysis-engine-v92.js` and `engineering-structural-analysis-engine-v92.css` if they were added by this patch and no later feature depends on them.
- Hard-refresh or unregister the service worker if the v92 shell remains cached.

The installer creates a directory `.terravex-v92-backup-<timestamp>` containing the original `index.html` and `sw.js`.

## Runtime input reminder

The solver starts with a **reference demonstration model** so the analytical pipeline can be tested. Do not mistake its section properties or resulting stress for a real design recommendation. For CAD-imported geometry, units must be explicitly selected and all supports, section properties and loads must be assigned before a successful run.
