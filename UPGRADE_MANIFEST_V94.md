# TERRAVEX v94 — Upgrade Manifest

## Package
**TERRAVEX v94 — AI Engineering Copilot & Autonomous Workflow**

Patch-only upgrade for an application already installed through v93. This is not a full application archive.

## Included files

| File | Action | Purpose |
|---|---|---|
| `engineering-ai-copilot-v94.js` | ADD | Local deterministic command interpreter, project readiness inspection, v91/v92/v93 engine orchestration, workflow ledger and multi-file report/project exports. |
| `engineering-ai-copilot-v94.css` | ADD | Responsive Copilot console, readiness monitor, quick commands and workflow step UI. |
| `Install-TerraVex-v94.ps1` | INSTALLER | Validates v90–v93 prerequisite assets/markers, backs up `index.html`/`sw.js`, references v94 assets and advances service-worker cache. |
| `test-ai-engineering-copilot-v94.cjs` | QA | Ten deterministic parser, readiness, manifest and CSV-safety tests. |
| `test-v94-orchestrator-harness.cjs` | QA | Mock integration test for structural solver, clash, construction sync, monitor refresh and output downloads. |
| `test-installer-markers-v94.cjs` | QA | Installer marker and idempotence simulation. |
| `START_HERE_V94.md` | DOCUMENTATION | Quick start and supported commands. |
| `INSTALLATION_AND_ROLLBACK_V94.md` | DOCUMENTATION | Windows installation and rollback. |
| `QA_AND_REGRESSION_REPORT_V94.md` | DOCUMENTATION | Test results and limitations. |
| `UPGRADE_MANIFEST_V94.md` | DOCUMENTATION | This manifest. |
| `SHA256SUMS_V94.txt` | INTEGRITY | SHA-256 for patch payload files, excluding this checksum file and outer ZIP. |

## Integration behavior
- The installer inserts the v94 stylesheet after the v93 stylesheet reference and the v94 script after the v93 script reference. Because the existing modules are deferred in document order, v94 initializes after v93.
- The new Copilot panel is appended to the existing `#page-aecworkbench` host. No new top-level navigation route is introduced.
- The service-worker cache generation is advanced to `terravex-apex-shell-v94-ai-engineering-copilot-workflow` and both v94 assets are precached.
- No existing calculation engine is replaced. All computations remain delegated to installed v91/v92/v93 APIs.

## Workflow sequence
1. Inspect current sources, CAD geometry, solids, structural model and construction records.
2. Check structural input readiness and call v92 only if the basic model/section/support/combo prerequisites are present.
3. Call v91 clash screening only if at least two current v90 solid meshes exist.
4. Refresh v93 construction data.
5. Refresh available model/3D/solver/construction monitors.
6. Generate v93 HTML report, JSON project pack, BOQ CSV and BBS CSV where APIs are available.
7. Mark unavailable stages SKIPPED/BLOCKED with the reason; never count them as successful.

## Engineering and AI boundaries
- This is a deterministic local command parser, not a hosted LLM or open-ended generative AI agent.
- Commands are allowlisted. CAD design modification, object deletion, approval, certification and construction release commands are not supported.
- v92 remains a limited 2D first-order linear-elastic Euler–Bernoulli frame solver.
- v91 remains the installed bounded 3D mesh/BIM clash screening engine.
- v93 remains the authority for manual BOQ, BBS, document registers, method notes and construction reports.
- Exported files are four separate downloads; there is no ZIP-generation library in this patch.
- Copilot messages and execution history are session-local; no cloud database or backend is added.
