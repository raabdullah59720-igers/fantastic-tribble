# TERRAVEX v76 — Side-by-Side Design Monitor Fix

## Objective
Place the existing 03A Live 3D Concept Massing and 03B 2D Floor Plan cards directly in the right-side monitor column beside `SELECT ANY DESIGN → GENERATE OUTPUT PACK`, while preserving 03C Reinforcement Detail & BBS in its existing Section 03 column.

## Root cause addressed
The prior v75 layout depended on deferred JavaScript to re-parent the viewer cards after DOMContentLoaded. That left their location dependent on script timing and successful initialization. The patch uses a guarded static HTML-parse-time mount after the target and source nodes exist, then retains an idempotent runtime verifier. It also applies final CSS rules that explicitly define the catalog as a two-column desktop layout and reset older dock/media rules.

## Changes
- `index.html`: v76 cache-busting references and static, guarded, idempotent mount of 03A/03B into `#tvxDesignViewerDockSlot` under `#tvxDesignOutputDock`.
- `advanced-workbench.css`: explicit desktop two-column layout; medium 320–390 px side monitor; compact stacked previews; container/mobile fallback places monitor below selector rather than hiding/fixing it.
- `advanced-workbench.js`: idempotent runtime verification, reflow/resize after mount, preserves 03C in the existing column, updates PWA cache/health/refresh references to v76.
- `sw.js`: app shell cache version bumped to `terravex-apex-shell-v76`.
- No existing runtime files are deleted; no new runtime dependencies are introduced.

## QA summary
- Static HTML mount and cache integration: 14 assertions PASS.
- Side-by-side monitor layout contract: 22/22 PASS.
- Engineering Companion regression: 32 assertions PASS.
- Architecture/Mansion legacy + extended regression: PASS.
- Reinforcement detail regression: 34 checks PASS.
- Engineering Project Workspace regression: 16/16 PASS.
- Solver Core integration: 14 assertions PASS.
- Solver Worker: 36 assertions PASS.
- Seven discipline monitors: 20 assertions PASS.
- Monitor render DOM assertions: 50 assertions PASS.
- Seven discipline render/download integration: PASS.
- PWA omnibox/cache checks: 9/9 PASS.
- Earth Traffic monitor regression: 25 assertions PASS.
- Engineering Automation Orchestrator: 33 assertions PASS.
- Engineering layout intelligence: 416 assertions PASS.
- `advanced-workbench.js`, `sw.js`, and QA test syntax checks: PASS.
- HTML: 1,757 IDs, 0 duplicates; 60 local asset references, 0 missing.
- CSS: 654 top-level rules, 0 parser errors.
- PWA cache name and health checker: v76; no v75 cache reference remains in `advanced-workbench.js`.

## Devil's Advocate review
- The viewer cards are not duplicated: static mount and runtime mount are idempotent.
- 03C reinforcement monitor is not moved into the side dock.
- Desktop dock is in normal document flow, not fixed or floating.
- Small container/mobile rules stack the monitor below the selector instead of hiding it.
- Existing Generate Output Pack controls and catalog selectors are retained.
- PWA cache health checker and service-worker cache were updated together to avoid a false stale-cache state.

## Limitations / not claimed
- Live GitHub deployment was not performed.
- Manual visual confirmation inside the user's Chrome/PWA was not possible in this environment; headless Chromium launch was blocked/timed out.
- Source-level DOM and CSS contracts were tested, but this does not guarantee identical behavior under every browser extension, viewport, or customized deployment.
- This is a layout/placement fix only; it does not change engineering solver accuracy or generate new construction design calculations.
