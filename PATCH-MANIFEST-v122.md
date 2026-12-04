# TERRAVEX v122 Patch Manifest

- Release: `v122.0.0`
- Target: `TERRAVEX APEX v121` already installed on top of v119/v120
- Delivery: one consolidated upgrade patch; not a full application archive
- Application files replaced: 5
- QA scripts: 6
- QA DXF fixtures: 4
- Documentation files: 4 (install, manifest, QA report and rollback)
- Data migration: none; existing local storage namespace retained

## Replace at repository root

| File | Purpose |
|---|---|
| `index.html` | Cache-busts the v122 parser and APEX modules |
| `sw.js` | New v122 cache name; preserves required application shell asset list |
| `site-plotting-animation-studio-v120.js` | v122 DXF parser/plotting engine additions |
| `terravex-apex-construction-platform-v121.js` | v122 upload, source handling and hybrid workflow logic; keeps existing filename and v121 local data namespace for compatibility |
| `terravex-apex-construction-platform-v121.css` | Upload status, workflow state and drag/drop feedback styles |

## New or changed behavior

- DXF intake recognises supported ASCII, Binary and UTF-16 encodings.
- Adds MESH and legacy Polyface Mesh face extraction.
- Improves geometry inventory, type counts, layer inventory and iterative bounding-box calculation.
- Drag/drop keeps a reliable in-memory `File` queue even when browser `DataTransfer` assignment is unavailable.
- Project can be registered from the upload prompt when no active project exists; user may cancel.
- Binary storage failures and project-metadata persistence failures are surfaced; a metadata-only file is never marked as fully stored.
- One successfully stored DXF can be auto-opened in Site Plotting; explicit per-document open action remains available.
- Hybrid stages remain engineer-gated; validation and professional approval stay BLOCKED until performed outside automatic extraction.
- Pending workflow events are not reported as completed engineering quantity/cost/procurement calculations.

## Compatibility

The v121 APEX local storage key/namespace is intentionally retained. Existing projects/documents remain readable; v122 adds workflow metadata and new extraction fields. No destructive data migration is included.
