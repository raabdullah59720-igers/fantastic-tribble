# TERRAVEX v91.1 — Installation & Rollback

## Requirements
- Existing TerraVex repository with **v90 and v91 already installed**.
- Windows PowerShell 5.1 or later for the provided installer.
- Commit/backup the repository before applying the patch.

## Automated installation
1. Extract this patch ZIP to a local folder.
2. Open PowerShell in that extracted folder.
3. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v91-1.ps1 -ProjectRoot "C:\path\to\your\TerraVex-repository"
```

4. The installer checks the v91 script/style references, service-worker cache, v90/v91 files and v91 API marker before writing.
5. It backs up `index.html` and `sw.js` into `.terravex-v91-1-backup-<timestamp>`.
6. It adds the two v91.1 assets, adds stylesheet/script references, and changes the service-worker cache to `terravex-apex-shell-v91-1-independent-3d-monitors`.
7. Commit and push the changed files to the same GitHub Pages branch.
8. Hard-refresh (`Ctrl + Shift + R`) after deployment.

The installer is idempotent with respect to asset references and shell entries. Re-running it will still create a fresh backup directory.

## Files added to repository root
- `engineering-independent-3d-monitors-v91-1.js`
- `engineering-independent-3d-monitors-v91-1.css`

## Files modified by installer
- `index.html`
- `sw.js`

No v90/v91 engine file is overwritten.

## Manual installation fallback
If PowerShell execution is unavailable, back up the repository and:
1. Copy the two v91.1 assets to the same root directory as `index.html`.
2. In the `<head>`, add after the v91 stylesheet:

```html
<link rel="stylesheet" href="engineering-independent-3d-monitors-v91-1.css?v=91.1">
```

3. In the script section, add after the v91 script:

```html
<script src="engineering-independent-3d-monitors-v91-1.js?v=91.1" defer></script>
```

4. Update the service-worker cache name to `terravex-apex-shell-v91-1-independent-3d-monitors` and add these entries to `REQUIRED_SHELL`:

```js
"./engineering-independent-3d-monitors-v91-1.js",
"./engineering-independent-3d-monitors-v91-1.css",
```

5. Commit and push.

## Acceptance test
- Create at least two current v90 prism solids.
- Confirm both new monitors are visible below the v91 clash monitor.
- Change projection, orbit, zoom and section plane in Monitor A. Monitor B must retain its own camera and section values.
- Run v91 clash screening and select an issue. Monitor B must show Object A (orange) and Object B (cyan) only.
- Change Monitor B camera and section. Monitor A must remain unchanged.
- Change the model; both monitors must refresh and old clash findings must be invalidated until v91 is rerun.

## Rollback
Preferred: revert the commit that introduced v91.1.

Manual rollback:
1. Restore `index.html` and `sw.js` from the backup directory created by the installer.
2. Remove `engineering-independent-3d-monitors-v91-1.js` and `engineering-independent-3d-monitors-v91-1.css` from the repository root.
3. Commit and push the rollback.
4. Hard-refresh the site. If a service worker retains stale resources, unregister the TerraVex service worker in browser site settings and reload.

The v90 and v91 files are untouched by this patch and should remain installed.
