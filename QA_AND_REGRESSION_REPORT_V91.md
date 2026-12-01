# TERRAVEX v91 — QA & Regression Report

## Scope
v91 adds a BIM-oriented object register and bounded 3D mesh clash/clearance screening for **v90-generated prism meshes** inside the existing AI Engineering Workbench. It adds a dedicated monitor, selected-pair AABB highlighting in the v90 3D viewport, and issue/report exports. It does not add a general IFC/BIM/MEP coordination engine.

## Executed deterministic tests

| Test group | Result | Evidence |
|---|---|---|
| Core clash geometry and reporting | PASS | 18/18 tests in `test-bim-clash-engine-v91.cjs` |
| Mocked mount, object register, run, issue selection and 3D AABB overlay | PASS | `test-bim-clash-mount-v91.cjs` |
| Old-result invalidation after model mesh signature changes | PASS | Included in mocked mount test |
| Installer required-marker/static check | PASS | `test-v91-installer-markers.cjs` |
| v90 viewport-hook replacement and resulting JavaScript syntax | PASS | `test-v91-v90-hooks.cjs` against the extracted v90 engine source |
| V91 engine JavaScript syntax | PASS | `node --check engineering-bim-clash-engine-v91.js` |
| V91 mount test JavaScript syntax | PASS | `node --check test-bim-clash-mount-v91.cjs` |
| Installer helper JavaScript syntax | PASS | `node --check` for CJS test helpers |
| CSS brace balance | PASS | Balanced braces in `engineering-bim-clash-engine-v91.css` |
| Patch ZIP integrity | PASS | `ZipFile.testzip()` returned no error |
| PowerShell installer execution | NOT VERIFIED | PowerShell is not installed in this build environment; script markers and replacement logic were statically/synthetically checked. |
| Live browser visual/pointer test | NOT VERIFIED | No live browser run was available for the user's deployed repository. |
| GitHub Pages deployment/PWA activation | NOT VERIFIED | No deployment was made to the user's repository. |

## Core geometry test cases

1. AABB overlap and separation.
2. Overlapping cube meshes create a surface-contact/intersection issue.
3. Face-touching meshes are reported as geometric contact for review.
4. Fully contained mesh is found through ray-cast containment.
5. Near separated solids create a clearance candidate.
6. Distant solids produce no issues.
7. Concave-prism AABB overlap without mesh contact remains unconfirmed.
8. Stale mesh skipping.
9. Hidden mesh inclusion toggle.
10. Optional stale-object inventory.
11. Browser object-count cap.
12. Invalid face-index rejection.
13. CSV escaping.
14. HTML report escaping and limitations.
15. Negative clearance rejection.
16. AABB clearance is never labeled as confirmed geometry collision.
17. Duplicate object-ID rejection.
18. CSV formula-leading value neutralization.

## How findings are interpreted

- `MESH_SURFACE_CONTACT_OR_INTERSECTION`: triangle-mesh surfaces touch or intersect within tolerance. This is a confirmed mesh-level geometric contact finding, **not automatically a design defect**; intentional joints and connections must be reviewed.
- `MESH_CONTAINMENT_OVERLAP`: a vertex of one closed mesh lies inside the other mesh under ray-cast screening.
- `AABB_OVERLAP_UNCONFIRMED`: object boxes overlap but mesh surface/containment tests did not confirm overlap, or the computation limit was reached.
- `AABB_CLEARANCE_CANDIDATE`: the AABBs are separated by a distance within the user threshold. It is a conservative lower-bound screen, not exact mesh surface clearance.

The 3D viewport highlight outlines the selected pair's AABBs (orange = A, cyan = B). It does not draw the exact intersection curve or collision volume.

## Performance safeguards

- Maximum 250 solid objects per run.
- Maximum 6,000 triangles per object.
- Maximum 750,000 triangle-pair tests per run.
- Maximum 500,000 containment ray/triangle tests per run.
- Maximum 5,000 issue records.
- If a configured limit is reached, the report is marked as computation-limited/partial rather than claiming the model is clash-free.

## Release boundaries

- Only current v90 generated prism meshes are screened. Existing CAD paths without generated v90 solids are not treated as collision solids.
- No automatic IFC/Revit/DWG solid extraction, MEP pipe/duct conversion, object classification or discipline-specific clash rule sets are included.
- Mesh contacts can be intentional and should be reviewed against project design intent.
- AABB clearance is not a true minimum-distance computation between mesh surfaces.
- Containment testing assumes closed, usable prism mesh surfaces.
- No FEA, load analysis, structural design checks, code compliance, buildability review or construction approval is performed.

## Release assessment
**Core engine and mocked UI integration: PASS. Installer execution on Windows, live browser acceptance and GitHub Pages deployment: PENDING.** Apply to a backed-up v90 repository and complete the ASCII DXF acceptance workflow in `INSTALLATION_AND_ROLLBACK_V91.md` before relying on project results.
