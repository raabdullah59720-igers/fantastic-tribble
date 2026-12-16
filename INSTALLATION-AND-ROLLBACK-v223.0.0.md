# TERRAVEX Engineering Production Foundation v223.0.0

## Scope

This is a **patch-only root overlay**, based on the uploaded `fantastic-tribble-main` source and its known v187.1 Field CAD add-on. It adds an Engineering Trust & Release panel, deterministic design-input fingerprinting, runtime module inventory, audit JSON export, safer optional navigation grouping, and a narrow fix for the existing v109 geotechnical module's one-argument DOM lookup bug. It also carries forward the v187.1 Field CAD exporter.

It does **not** implement the complete v3.0 roadmap. Full 3D frame/shell FEM, complete executable BNBC numerical rule packs, complete RCC/steel/geotechnical/MEP/fire design engines, semantic BIM, and construction approval automation remain outside this release.

## Before installation

1. Make a Git branch or full backup of the current repository.
2. Keep a copy of `index.html`, `sw.js`, and `geotechnical-intelligence-core-v109.js`.
3. Extract this ZIP into a temporary folder. The runtime files are at the archive root; do not upload a nested wrapper folder.
4. Run the preflight against the target repository:

```bash
node QA/preflight-v223.cjs /path/to/your/terravex-repository
```

The preflight accepts only the exact uploaded baseline or the exact known v187.1 baseline. It refuses unknown/customized entry-point hashes and unknown existing copies of add-on files. A refusal means **MERGE REQUIRED**; do not force an overwrite.

## Files to apply

Copy the archive contents into the repository root, preserving the `QA/` folder structure.

| File | Action | Purpose |
|---|---|---|
| `index.html` | REPLACE | Adds the v223 trust panel, optional navigation groups, v187 exporter and cache-busted v109 script reference. Existing page IDs, original script paths and navigation destinations are preserved. |
| `sw.js` | REPLACE | Advances the shell cache to v223 and precaches the new runtime assets. Existing shell assets are retained. |
| `geotechnical-intelligence-core-v109.js` | REPLACE | Backward-compatible fix for the module's existing `$(id)` mount calls. Public API/global version remains v109.0.0. |
| `design-intelligence-field-cad-export-v187.js` | ADD | Carries forward the previously tested v187.1 field CAD exporter. |
| `engineering-trust-release-control-v223.js` | ADD | Runtime module inventory, project revision evidence, SHA-256 fingerprint, HOLD rules and audit JSON export. |
| `engineering-trust-release-control-v223.css` | ADD | Isolated styling for the trust panel and grouped navigation. |
| `QA/*` | ADD | Preflight, repeatable tests and reports. |

Do not delete unrelated source files. Do not clear Local Storage or IndexedDB. Do not rename existing panels or IDs.

## After upload

1. Commit and allow GitHub Pages to publish the repository.
2. Open the site over HTTPS and allow the service worker to update.
3. Use a hard refresh (`Ctrl+Shift+R`) once the deployment is complete.
4. Open Engineering Studio and find **ENGINEERING TRUST & RELEASE CONTROL CENTRE**.
5. Select **Inspect engineering modules**. Review missing modules and missing API methods.
6. With a real, calculated Section 01 model and current v172/v185 geometry/detail inputs, select **Capture project SHA-256 fingerprint**.
7. Select **Download trust audit JSON** to retain the audit evidence.
8. Confirm that missing required engines or stale geometry/detail remain `HOLD`. A successful software audit is not construction approval.
9. Test all three v187 field CAD export options against a real project before field use. Review each generated drawing and its HOLD register.

## Rollback

1. Restore the backed-up `index.html`, `sw.js`, and `geotechnical-intelligence-core-v109.js`.
2. Remove only the added files if they were not present before installation:
   - `design-intelligence-field-cad-export-v187.js`
   - `engineering-trust-release-control-v223.js`
   - `engineering-trust-release-control-v223.css`
3. Preserve all project data, Local Storage and IndexedDB. Do not clear browser storage as a rollback step.
4. Redeploy and allow the restored service worker to activate.

## Important compatibility notes

- This package is based on the uploaded baseline hashes recorded in `PATCH-MANIFEST-v223.0.0.json`.
- If your current `index.html`, `sw.js` or v109 module has been customized beyond the accepted hashes, merge manually. Do not overwrite it.
- The uploaded baseline refers to `design-output-fidelity-v136.js` and `.css`, but those two files are absent from that upload. This release does not fabricate replacements.
- The v109 geotechnical module refers to `geotechnical-knowledge-base-v109.json`, which is also absent from the uploaded baseline. Its knowledge-base panel may therefore report that the data file is unavailable until the genuine file is supplied.
- Browser-based full-app validation is limited by the test environment's blocked top-level navigation and opaque-origin storage restrictions. See `QA/TEST-REPORT-v223.0.0.md`.

## Engineering release boundary

The trust panel checks runtime API presence and source-input readiness. It does not perform a complete design verification, certify code compliance, replace an independent engineering check, issue authority approval or grant `APPROVED FOR CONSTRUCTION`.
