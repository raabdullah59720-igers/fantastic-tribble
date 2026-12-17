# TERRAVEX Selected Design Output Recovery v164

## Browser-test-driven repair
- Fixed the real design-commit blocker in the Engineering Studio `dimensionSummarySvg()` path: it now calls the closure-local `escHtml()` helper instead of an out-of-scope `esc()` identifier.
- Preserves v162 selected-design persistence when the optional heavy output snapshot is unavailable.
- Preserves 2D DXF, 3D DXF and Complete Engineering Report HTML output actions and visible export-state feedback.
- Advances script cache-busting references and service-worker shell cache to v204.

## Compatibility
- Keeps the existing persistent-output storage key so saved v161/v162 selections remain available.
- No unrelated modules, APIs, or application panels are removed.

- Fixed refresh persistence fingerprint mismatch caused by Section 01 changing its auto-generated display title when a composition is committed. User-authored project titles remain identity-bearing.

## Chromium verification (17 Dec 2026)
- Real UI click/download verified for 2D DXF (65,146 bytes), 3D DXF (178,065 bytes), and Complete Engineering Report HTML (252,805 bytes).
- Same-tab refresh restored the selected composition and re-enabled the three direct export actions.
- 10/10 Chromium browser checks and 14/14 Node regression checks passed.
- Separate Complete Field Package ZIP workflow is not certified by this run; its legacy generator was not modified.
