# TERRAVEX v69.1 — Monitor Visibility Hotfix QA

## Root cause identified
`advanced-workbench.js` moves 03A, 03B and 03C into `#tvxDesignOutputDock` on startup. Existing responsive CSS set `.tvx-pdf-cat-dock{display:none}` at widths <=760px and only revealed it after `tvx-dock-active`, which was toggled when a catalog design was selected. It also hid `.eng-plan-card` on narrow screens. This contradicted the requirement that the reinforcement monitor be available directly with the engineering monitors.

## Fix
- The persistent output dock is now shown in normal document flow on narrow screens even before any catalog design is selected.
- 03A / 03B / 03C stay in their established order in the dock.
- 2D plan is no longer hidden on narrow screens.
- Reinforcement monitor visibility is explicitly restored.
- Reinforcement asset query version and service-worker cache version bumped to v69.1.
- The Engineering safety banner now accurately describes the v69 engineer-specified detailing tool; it still clearly states that reinforcement demand and code compliance are not calculated.

## Verification
- Focused monitor-visibility regression assertions: PASS.
- Reinforcement calculation and CAD/BBS regression suite: 34 assertions PASS.
- Architecture regression suite: PASS.
- Engineering companion regression suite: 32 assertions PASS.
- Styled DXF export suite: 20 assertions PASS.
- RF suite: 5/5 PASS.
- Space environment: 11 assertions PASS.
- Space communications relay: 21 assertions PASS.
- Voice-mail service regression: PASS.
- Earth traffic monitor: 25 assertions PASS.
- PWA omnibox/asset regression: PASS.

## Honest limitations
Browser visual verification and native AutoCAD testing are not completed in this environment. This fix addresses a confirmed responsive CSS visibility defect in the source. GitHub deployment is not performed by this patch.
