# TERRAVEX v77 — Original Live Monitor Side Preview Fix

## Root cause addressed
The previous layout strategy relied on late DOM re-parenting of the 03A/03B viewer cards. The side-dock slot could exist while the original visualization cards remained in their previous Section 03 column, or a previous copied-card variant could produce duplicate canvas IDs. Duplicate IDs make `getElementById()` return the first occurrence, so Three.js/canvas initialization can attach to the wrong element.

## v77 implementation
- Physically moved the **original** 03A Live 3D Concept Massing card into `#tvxDesignViewerDockSlot` inside `#tvxDesignOutputDock` in the HTML source.
- Physically moved the **original** 03B 2D AutoCAD Floor Plan card into the same slot.
- Did not clone either card or canvas; each original viewer ID appears exactly once.
- Kept 03C Reinforcement Detail & BBS Monitor in its original Section 03 `.eng-visual-column`.
- Added an explicit default-visible side-dock class and a final high-specificity medium-width layout block.
- Desktop side column: 320–380px. Narrow screens stack below the selector and remain visible.
- Retained the existing Three.js stage, 2.5D fallback canvas, 2D canvas, controls and original render code.
- Kept runtime docking idempotent; when the original cards are already in the slot, no duplicate nodes are created.
- Bumped CSS/JS query versions and service-worker cache to v77; aligned PWA refresh checker.

## QA results
- 19/19 existing root regression scripts passed after updating stale historical test expectations to the current v77 source/API contract.
- Dedicated v77 original-monitor mount contract: 16/16 PASS.
- Full JavaScript/CJS syntax check: PASS.
- HTML audit: 1,758 IDs, zero duplicates.
- Structural DOM check: `engThreeModelStage`, `engMassCanvas`, `engPlanCanvas` each occur once and are descendants of `tvxDesignViewerDockSlot`.
- `tvxRebarMonitor` remains outside the side-dock slot.
- CSS parse: 669 top-level rules, zero parser errors.
- Service-worker required shell assets: 77 listed, zero missing.

## What was not verified
- Live GitHub Pages deployment was not performed.
- Real Chrome/Edge visual interaction could not be run in this environment because browser launch/navigation is restricted by the host administrator.
- Native AutoCAD/BricsCAD visual testing was not performed.

This release fixes DOM placement and responsive visibility. It does not change or certify engineering calculations.
