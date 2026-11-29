# TERRAVEX v75 — QA / Devil's Advocate Report

## Release
Side-by-Side Design Monitor Layout Upgrade — v75

## Changes reviewed
- 03A Live 3D Concept Massing moved to the right-side output monitor.
- 03B 2D AutoCAD Floor Plan Preview moved to the right-side output monitor.
- 03C Reinforcement Detail & BBS Monitor stays in its original Section 03 visual column.
- Desktop right monitor width: 350–420 px; internal scroll; no sticky/fixed top overlay.
- Narrow layout: selector first, monitor below; monitor remains visible.
- CSS/JS cache-busting and PWA shell cache advanced to v75.

## New layout contract
`test-side-by-side-monitor-v75.cjs`: **22/22 assertions PASS**.

## Existing regression scripts
14 test scripts executed successfully:
- Architecture Form Studio
- Engineering Depth System (32 assertions)
- Engineering Layout Intelligence (416 arrangement assertions plus layout-contract checks)
- Engineering Automation Orchestrator (33 assertions)
- Styled DXF Export (20 assertions)
- Earth Traffic 3D Monitor (25 assertions)
- PWA Omnibox / integration suites
- Space Environment (11 assertions)
- Space Communications Relay (21 assertions)
- RF Intelligence (5 assertions)
- Voice Mail service
- Connectivity Lab (6 assertions)
- VPN Bridge (11 Python tests)
- Relay Server (14 check groups)

## Static integrity
- 48 JavaScript/CJS files syntax checked: no errors.
- `index.html`: 1,756 IDs, zero duplicates.
- `advanced-workbench.css`: 640 top-level rules parsed, zero CSS parser errors.
- Missing local script/stylesheet references: zero.
- Layout DOM contract: selector is first grid child; output dock second; viewer slot inside dock.
- v75 cache name agrees between `sw.js` and PWA refresh logic.

## Devil's Advocate findings / limits
- The 3D/2D preview cards are existing concept renderers, not construction-ready BIM or FEM models.
- The selected output monitor's report area remains below the preview cards inside the same scrollable dock; the dock is not intended to remain pinned while the entire page scrolls.
- On narrow containers, a side-by-side layout would become cramped; the monitor intentionally stacks below the selector rather than shrinking below readable width.
- The reinforcement 03C monitor remains separate to preserve its detailed input interface and is not duplicated.
- No browser GUI screenshot or live GitHub deployment was performed in this environment. Source/static/regression tests do not guarantee zero runtime defects on every display/browser.

## Result
Automated source and regression checks passed. Ready for user-side deployment verification after repository backup.
