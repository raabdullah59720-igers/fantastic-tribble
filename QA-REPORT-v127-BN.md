# TERRAVEX APEX v127 — QA ও সীমাবদ্ধতা প্রতিবেদন

## QA scope

v127 একটি patch-only background integration; নতুন navigation item বা standalone page যোগ করে না। Existing Engineering/Foundation/Reinforcement/Site/Construction/MEP/BIM/QA-QC/QS workspaces-এ input capture group যুক্ত করে এবং v125/v126 shared API ব্যবহার করে।

## v127-specific tests

- `QA/test-v127-core.cjs`: PASS — benchmark comparison arithmetic, tolerance boundary, invalid input handling ও discipline-group definitions.
- `QA/test-v127-static.cjs`: PASS — v125→v126→v127 script order, CSS/JS references, existing workspace anchors, service-worker version/asset references ও no-new-navigation check.
- `QA/test-v127-preservation.cjs`: PASS — patch replace-list শুধু `index.html` ও `sw.js`; protected app/solver/module files replace list-এ নেই; existing navigation/page anchors retained.
- JavaScript syntax: PASS.
- Service-worker required shell: PASS — 139/139 required assets present in the assembled v119→v127 stack.
- HTML IDs: PASS — 2,076 IDs scanned; no duplicate IDs.
- HTML local JS/CSS references: 2 pre-existing missing references remain (`engineering-computational-design-accuracy-core-v113.css` and `.js`). These are in the prior application chain and are not introduced or modified by v127; they are not in the required service-worker shell.

## Existing engineering solver regression suites run

- Structural Analysis v92: 17/17 PASS.
- RCC Design v98: 29/29 PASS.
- Steel Design v97: 21/21 PASS.
- Foundation/Geotechnical v99: 34/34 PASS.
- BIM Clash Engine v91: 18/18 PASS.
- BIM Clash Mount/UI v91: PASS.
- BOQ/BBS/Construction Documents v93: 15/15 PASS.
- Unified Civil/Structural Intelligence v100: 19/19 PASS.

## Existing harness limitations observed

Several older cumulative test scripts contain hard-coded expectations for an earlier version marker or an earlier asset path. Those exact-string assertions are obsolete in the later cumulative stack and therefore do not pass unchanged:

- v125 static test expects the v125 release marker, while the current index is v127.
- v126 static test expects the old v126 service-worker cache name, while the current cache is v127.
- v126 preservation test compares `app.js` directly with the original raw ZIP; `app.js` was changed in an earlier v121 upgrade. v127 does not include or replace `app.js`.
- Older TABGES test scripts include a v105/v106 asset-version expectation mismatch; one AI backend test also references a `tabges-ai-backend/server.mjs` file not present in the assembled static-app source.
- v112 static verification test expects its historical service-worker cache identifier rather than the current later cache version.

The v125 core and v126 record/conflict functional tests passed. Version-pinned tests above should be updated to the current cumulative release before being treated as current acceptance tests.

## Implemented in v127

- Eight inline evidence input groups mounted into existing engineering workspaces.
- Four additional structured input registers for structural model assumptions, MEP conditions, BIM/CAD model basis and QS measurement/rate basis.
- Project ID context and project-switch refresh.
- Project readiness dashboard combining v125 input preflight and v126 evidence metadata readiness, displayed separately.
- Project input manifest JSON export.
- User-entered expected/actual solver benchmark comparison ledger with same-unit and user-defined tolerance checks.
- Input change events mark dependent outputs stale via v125; no automatic heavy solver rerun or stale-flag clearing.

## Not implemented / not verified

- v127 does not change solver coefficients, FEM formulations, RCC/steel member design algorithms, geotechnical methods, MEP calculations or BIM geometry processing.
- Benchmark comparison stores user-supplied expected/actual values; it is not automatic solver calibration or full solver validation.
- Evidence forms store structured values and references only. Original PDF/DWG/XLSX/IFC files are not parsed, cryptographically authenticated or issuer/laboratory credentials verified by v127.
- The readiness dashboard is input/evidence metadata preflight, not a structural design PASS or construction release.
- Data remains browser-local through inherited v125/v126 storage; there is no server database, encrypted cloud backup or multi-device sync.
- Live Chromium interaction, GitHub Pages deployment and real-project engineering acceptance were not run in this build environment.

## Release disposition

v127 patch-specific syntax, static integration, preservation and source-level checks pass. Multiple existing solver regression suites listed above pass. The known earlier-stack harness/version mismatches and two pre-existing v113 references should be resolved separately. Professional engineering validation and real-browser deployment acceptance remain mandatory before project or construction use.
