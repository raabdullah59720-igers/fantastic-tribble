# QA Results — TERRAVEX v167.0.0

## Automated checks

| Check | Result |
|---|---|
| `node --check advanced-workbench.js` | PASS |
| `node --check sw.js` | PASS |
| PDF-derived catalogue classification | 225 / 225 mapped |
| Named building profiles | 32 / 32 mapped to the existing named massing profile library |
| Curated pile option classification | 20 / 20 mapped to geometry / annotation / HOLD state |
| Total selector catalogue | 245 records |
| Full composition integration render | 64 selected components retained in source order and manifest |
| Native WebGL harness | PASS at simulated 60 / 75 / 120 Hz cadence; 59 frames in the test interval, estimated 60 / 61.2 / 60 FPS |
| 2.5D fallback harness | PASS; 59 frames in the test interval, estimated 60 FPS |
| Exact snapshot mismatch gate | PASS; modified rendered snapshot blocked, restored snapshot synchronized |
| Manifest ID / count guard | PASS |
| Specific Window Design Types choice overrides generic architecture “Window Design” marker | PASS |
| Pile load-transfer annotation-only and unsupported group-layout HOLD states | PASS |
| Basket-chip removal sync wiring | PASS (regression source-path assertion) |
| v155 category sync regression | PASS in 4 harness profiles |
| v157 design accuracy regression | PASS in 4 harness profiles |
| v152 / v154 live 3D stability regressions | PASS in 4 harness profiles each |
| v157 canonical parametric model test | PASS, 22 checks |
| HTML ID audit | 2,239 IDs, zero duplicates |
| Service Worker cache-bust / precache wiring | PASS |

The full integration case used all 33 architecture records, one building, one staircase, one window, one record from each of the eight future-structural families, and all 20 curated pile records (64 components total). It also verified that a specific Window Design Types choice takes precedence over the generic architecture “Window Design” selector marker. The 245-record classification test separately checked every selectable catalogue record.

## Browser/deployment verification not completed

An actual Chromium page navigation attempt was blocked by the execution environment (`ERR_BLOCKED_BY_ADMINISTRATOR`) for both local HTTP and file URLs. Therefore full browser startup, GitHub Pages runtime deployment and user-driven click-through acceptance are **not claimed as passed**. The tests above use the app's WebGL/2.5D runtime harness and static source checks.

## Pre-existing source issues not changed by this patch

The merged source `index.html` still contains four unresolved local references from earlier releases:
- `storm-to-fusion-research-chamber-v123.js`
- `storm-to-fusion-research-chamber-v123.css`
- `design-output-fidelity-v136.js`
- `design-output-fidelity-v136.css`

They were not modified because they are unrelated to the 01B → 03 sync task and changing them could affect existing workflows.

## Engineering interpretation

No 90%+ design accuracy, CAD identity, structural code compliance or construction approval is claimed. Many PDF-derived catalog entries are name-only and are represented by family-matched schematic geometry. The synchronization test establishes that the same selected records, order and metadata reach the 03 renderer—not that the missing source drawing geometry has been reconstructed exactly.
