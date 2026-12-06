# Rollback — v137.1

1. Restore the backed-up `index.html`, `sw.js`, and `advanced-workbench.js` from immediately before v137.1.
2. Delete the new `footprint-concept-integration-v137.js` file.
3. Commit/publish the restored files.
4. Hard refresh the site. If the browser still serves the old app shell, unregister the TerraVex Service Worker from DevTools → Application → Service Workers, then reload.
5. Keep the v134/v135/v136 files unchanged; this rollback is limited to the v137.1 layer.
