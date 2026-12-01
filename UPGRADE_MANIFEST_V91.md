# TERRAVEX v91 — Upgrade Manifest

## Release
**TERRAVEX v91 — BIM & Advanced 3D Clash Detection**

## Package type
Patch-only package. It is not a full TerraVex application archive and does not contain the original repository.

## Files in this patch

| File | Action | Description |
|---|---|---|
| `engineering-bim-clash-engine-v91.js` | ADD | Object registry, broad-phase AABB sweep, triangle-mesh contact/intersection screening, containment ray test, clearance candidates, issue register, viewport AABB highlight, JSON/CSV/HTML reporting. |
| `engineering-bim-clash-engine-v91.css` | ADD | Responsive styling for BIM object register, clash issue register, status metrics and selected-pair overlay. |
| `Install-TerraVex-v91.ps1` | INSTALLER | Validates v90, adds v91 assets, advances service-worker cache, patches v90 viewport API/event hooks, and backs up modified files. |
| `test-bim-clash-engine-v91.cjs` | QA | 18 deterministic geometry and report tests. |
| `test-bim-clash-mount-v91.cjs` | QA | Mocked UI, object register, issue selection, viewport AABB overlay and stale-result invalidation test. |
| `test-v91-installer-markers.cjs` | QA | Static installer marker and payload checks. |
| `test-v91-v90-hooks.cjs` | QA | Applies v91 hook replacements in memory to an installed v90 engine and syntax-checks the transformed source. |
| `START_HERE_V91.md` | DOCUMENTATION | Prerequisite and quick-start. |
| `INSTALLATION_AND_ROLLBACK_V91.md` | DOCUMENTATION | Installation, acceptance test and rollback. |
| `QA_AND_REGRESSION_REPORT_V91.md` | DOCUMENTATION | Test results and scope limitations. |
| `UPGRADE_MANIFEST_V91.md` | DOCUMENTATION | This manifest. |
| `SHA256SUMS_V91.txt` | INTEGRITY | SHA-256 checksums for patch payload files (excluding the checksum list and ZIP wrapper). |

## v91 monitor capabilities
- Current v90 generated prism mesh object register.
- Per-object bounding boxes, layer, source path, current/stale state, triangle count and recorded geometric volume.
- X-axis sweep-and-prune AABB broad phase.
- Triangle-triangle surface contact/intersection detection with coplanar projection handling.
- Ray-cast containment detection for nested closed prism meshes.
- User-set AABB clearance threshold; separated AABBs within the threshold are labeled `AABB_CLEARANCE_CANDIDATE`, not exact surface clearance.
- Distinct issue types for mesh surface contact/intersection, mesh containment overlap, unconfirmed AABB overlap and AABB clearance candidate.
- Pair selection highlights both objects' bounding-box outlines in the existing v90 viewport: orange for A, cyan for B.
- JSON, CSV and HTML report exports.
- Previous clash results are invalidated when the underlying solid mesh signature changes.

## Existing files modified by the installer
- `index.html`: v91 asset references.
- `sw.js`: v91 cache version and precache entries.
- `engineering-solid-model-engine-v90.js`: public render-state/projection API and a render-completion event needed for viewport highlighting.

## Technical and engineering limits
- The engine analyzes **only current v90 generated prism meshes**. It is not yet a general IFC/BIM model parser, MEP coordination system, Revit/IFC solid collision engine or general B-rep solver.
- A mesh contact finding means triangles touch/intersect within the geometric tolerance. It may be an intentional connection. Severity is `REVIEW` for contact; the result still requires design-context review.
- Containment is checked by ray casting against closed prism triangle meshes. Invalid, non-current or unsupported meshes are skipped and listed separately.
- AABB overlap without triangle contact/containment is `AABB_OVERLAP_UNCONFIRMED`, not a confirmed clash.
- Clearance candidates use the Euclidean gap between AABBs, which is a lower bound on object-to-object distance, not exact mesh surface clearance.
- The viewport highlight outlines the selected pair's AABBs; it does not paint the exact intersection curve or collision volume.
- Object count, per-object triangle count, triangle-pair tests, containment ray tests and issue count are capped to protect modest hardware. A limited run is visibly marked partial.
- No structural adequacy, material compatibility, code compliance, constructability approval or engineering sign-off is generated.

## Compatibility
Install on a backed-up TerraVex repository with v89 and v90 already installed. The installer checks the exact v90 source markers and aborts rather than guessing if the target app differs.
