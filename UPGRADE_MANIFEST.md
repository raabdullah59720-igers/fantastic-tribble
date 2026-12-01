# TERRAVEX v87 — Upgrade Manifest

## Target baseline
- User-uploaded source archive: `fantastic-tribble-main (14).zip`
- Source archive SHA-256: `7adabf879c399b90f31c6656e08788c788712cce1a0cc7d61086f2b2ab26b84f`
- Observed application shell cache before upgrade: `terravex-apex-shell-v86-engineering-intelligence`
- Upgrade release: `TERRAVEX v87 — Engineering Construction Preparation Control Deck`

## Delivery scope
This is a **patch-only** package. It is not a complete TerraVex application archive.

| Relative path | Action | Purpose |
|---|---|---|
| `index.html` | REPLACE | Rebrands the existing independent Engineering Project Workspace as the AI Engineering Workbench; loads the new stylesheet and module. Existing page IDs and existing upload/2D/3D controls are preserved. |
| `sw.js` | REPLACE | Bumps the PWA shell cache to v87 and precaches the two new runtime assets. |
| `engineering-construction-preparation.css` | ADD | Responsive styling for the new control deck and seven monitor cards. |
| `engineering-construction-preparation.js` | ADD | Adds workflow controls, source-based monitor statuses, HTML review report, browser print/PDF workflow and JSON manifest export. Reuses existing workspace APIs. |
| `test-engineering-construction-preparation.cjs` | ADD | Focused static integration contract test (9 assertions). |
| `UPGRADE_MANIFEST.md` | ADD | This manifest. |
| `INSTALLATION_AND_ROLLBACK.md` | ADD | GitHub installation and rollback instructions. |
| `QA_AND_REGRESSION_REPORT.md` | ADD | Verification results and known limitations. |
| `SHA256_CHECKSUM.txt` | ADD | SHA-256 checksums for package files (excluding the ZIP itself). |

## Design decisions
- The existing `page-engworkspace` is already a separate navigation page from Engineering Studio. The patch upgrades and renames that independent page instead of creating a duplicate workspace with a second upload store.
- The original workspace's upload pipeline, supported ASCII-DXF parser, 2D canvas, Three.js 3D viewport, discipline monitors, solver core, source inventory and exports remain the underlying systems.
- The new module does not duplicate file storage or re-parse files.
- Clash detection and material BOQ/costing are explicitly marked unavailable/unverified. No fake results are generated.
- The new report is a source-intake and evidence-gap review. It is not a construction design certificate.
- This release uses deterministic local parsing/rules. No generative-AI inference service is connected.

## Compatibility
Designed against the uploaded source archive only. Apply to the same repository baseline or reconcile changes manually. Do not blindly overwrite a newer or different TerraVex branch.
