# Rollback — TERRAVEX v129

If v129 causes an issue, restore the four replaced files from the immediately preceding v128 cumulative baseline:

1. `index.html`
2. `sw.js`
3. `advanced-workbench.js`
4. `building-floor-coordination-v111.js`

Then remove only these v129-added assets:

1. `live3d-interior-room-geometry-v129.js`
2. `live3d-interior-room-geometry-v129.css`

Commit and redeploy. Perform a hard refresh after deployment so the prior service-worker shell is reloaded.

Do not delete browser IndexedDB/localStorage or project data as part of this rollback. No existing solver module or app data schema is migrated by this patch.
