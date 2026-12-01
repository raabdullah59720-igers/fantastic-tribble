# TERRAVEX v94 — Installation & Rollback

## Prerequisites
Install the existing TerraVex upgrade chain through v93 first: v90, v91, v91.1, v92 and v93. The installer validates required module files, v93 index references, Workbench host and v93 service-worker cache marker before changing the project.

## Recommended installation (Windows PowerShell)
1. Download and extract `TERRAVEX_V94_AI_ENGINEERING_COPILOT_AUTONOMOUS_WORKFLOW_PATCH_ONLY.zip`.
2. Back up/commit the current repository or create a Git branch.
3. Open PowerShell in the extracted patch folder.
4. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v94.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

The installer backs up `index.html` and `sw.js` to a timestamped `.terravex-v94-backup-*` directory, copies the two new assets, adds their index references, advances the service-worker cache and adds both assets to the precache list. It fails before modifying project files if required v90–v93 prerequisites or markers are missing.

## Manual installation
If PowerShell cannot be used:

1. Copy `engineering-ai-copilot-v94.js` and `engineering-ai-copilot-v94.css` into the existing TerraVex repository root.
2. In `index.html`, add after the v93 CSS reference:

```html
<link rel="stylesheet" href="engineering-ai-copilot-v94.css?v=94">
```

3. In `index.html`, add after the v93 JS reference:

```html
<script src="engineering-ai-copilot-v94.js?v=94" defer></script>
```

4. In `sw.js`, change the v93 cache name to:

```js
const CACHE_NAME = 'terravex-apex-shell-v94-ai-engineering-copilot-workflow';
```

5. Add these entries inside `REQUIRED_SHELL`:

```js
"./engineering-ai-copilot-v94.js",
"./engineering-ai-copilot-v94.css",
```

6. Commit the changed `index.html`, `sw.js` and two new assets to the same GitHub Pages branch.

Do not upload the ZIP file itself expecting GitHub Pages to extract it. Extract the patch and copy the contained files to the repository root.

## Verify after deployment
1. Hard-refresh (`Ctrl + Shift + R`) after Pages deployment.
2. Open **Engineering Sector → AI Engineering Workbench**.
3. Scroll below the v93 Construction Documentation panel to **AI Engineering Copilot & Autonomous Workflow**.
4. Type `help`, then `inspect project`.
5. Run the structural solver only after valid v92 input data; run clash screening only with at least two current v90 solids.
6. Try `run full workflow` and review each step's COMPLETE/SKIPPED status plus the four output downloads.

## Rollback
Preferred rollback: revert the Git commit that introduced v94.

Manual rollback:
- Restore the backed-up `index.html` and `sw.js` from `.terravex-v94-backup-*`.
- Remove `engineering-ai-copilot-v94.js` and `engineering-ai-copilot-v94.css` if they did not exist before.
- Hard-refresh the app. If the previous shell is still cached, unregister the TerraVex service worker in browser site settings and reload so the restored worker can register.

## Important
This v94 release is a local deterministic command orchestrator. It is not connected to a hosted LLM/API. The workflow invokes the installed v91/v92/v93 engines and cannot replace them or certify their outputs. Generated reports and history are browser-session artifacts until the user downloads them.
