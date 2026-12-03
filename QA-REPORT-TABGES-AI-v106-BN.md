# TABGES AI Design Bridge v106 — QA Report

**Base:** Uploaded TerraVex repository ZIP `fantastic-tribble-main (16).zip`  
**Release:** v106.0.0  
**Date:** 2026-12-03

## Targeted verification

| Test | Result |
|---|---:|
| Existing TABGES regression suite | 39 / 39 PASS |
| New AI bridge / API adapter suite | 18 / 18 PASS |
| `tabges-advanced-workbench.js` syntax | PASS |
| `advanced-workbench.js` syntax | PASS |
| `tabges-ai-backend/server.mjs` syntax | PASS |
| Static HTML ID order | 1,866 / 1,866 preserved |
| Duplicate static HTML IDs | 0 |
| Service-worker required shell assets | 85 found / 0 missing |
| Service-worker / PWA refresh diagnostic cache marker | MATCH |

The AI adapter route test uses a mocked provider response. It verifies the backend request contract and patch-validation path without making a live API call or incurring provider charges.

A clean overlay test was also performed: the 19-entry update archive was extracted over the uploaded 430-file repository, producing a 439-file repository (no baseline files were removed). The legacy TABGES tests (39/39), new AI bridge tests (18/18), and site-report integration test passed from the overlaid copy.

## Scope verified

- Existing TABGES project schema, local parser, 100-storey concept limit, project history, 2D/3D views, wireframe, section view and export functions retained.
- AI bridge consumes current project + conversation + free-form user instruction.
- Provider secret remains server-side; browser uses a separate optional access token.
- Missing/invalid token, unapproved origin, invalid storey/dimension/space type and unsupported patch properties are rejected.
- A clarification-required AI response cannot mutate the building project.
- Frontend cache-busting and service-worker refresh diagnostic now agree on the v106 cache name.

## Known limitations

The repository-wide `run-static-qa.py` script contains historical version assertions (including v50/v45/v46 and old v75 checks) that do not match the uploaded repository's original v105 TABGES service-worker cache and current module versions. It also exercises unrelated legacy panels. This script therefore remains a non-passing historical QA helper; the focused TABGES suites and direct structural checks above were used for this upgrade.

No live provider test was made because no user API key or deployed backend endpoint was supplied. The Node backend must be deployed separately from GitHub Pages. Generated drawings remain the existing schematic concept outputs and are not certified construction documents.
