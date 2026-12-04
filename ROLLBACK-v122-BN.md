# v122 Rollback Guide

## Code rollback

1. Restore the following five files from the exact v121 repository backup/commit:
   - `index.html`
   - `sw.js`
   - `site-plotting-animation-studio-v120.js`
   - `terravex-apex-construction-platform-v121.js`
   - `terravex-apex-construction-platform-v121.css`
2. Deploy GitHub Pages again and hard-refresh the browser. The restored v121 service worker/cache should replace v122 assets after its normal activation cycle.
3. Do not delete browser IndexedDB or localStorage when rolling back. v122 retains the v121 local storage namespace and adds fields to source-document records; old code can ignore those additional fields.

## Important data warning

Code rollback is not a data backup. Files uploaded through the browser remain in that browser's local IndexedDB. Keep original DXF files outside the browser and export project metadata before any browser reset. The metadata export does not contain binary document files.
