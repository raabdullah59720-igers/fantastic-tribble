# TERRAVEX APEX v69.2 — Devil's Advocate QA Report

## Release scope
Adds a prominent **AUTO-GENERATE FROM CURRENT BUILDING DESIGN** control and **MANUAL / MODERATE INPUT** mode to the existing 03C Reinforcement Detail & BBS Monitor. No new visible panel is created. Existing monitor, 2D/3D CAD, report, BBS and main-design linking workflows are retained.

## Functional behaviour
- Auto imports only supported geometry proxies from current Section 01 / Civil Engineering Companion inputs.
- Current member-specific engineer-entered reinforcement values are preserved and used where present.
- Missing member-level reinforcement inputs are explicitly listed; exports remain blocked until they are completed.
- Aggregate project-level reinforcement quantity is never assigned to an individual beam, column, slab or footing.
- Manual / Moderate returns to the existing editable fields without clearing values.
- Editing after Auto switches the mode to Manual.
- A main-design change or refreshed Section 01 model invalidates stale Auto output and requires regeneration.
- Existing monitor remains 03C beneath 03A and 03B; current v69.1 visibility hotfix is required and is not overwritten by this patch.

## Devil's advocate exclusions
The existing source analysis provides conceptual building/load and quantity summaries, not validated per-member actions. The patch does not invent reinforcement diameter, count, spacing, cover, member forces, fck/fy, hooks, laps, anchorage or cutting lengths. It does not claim full RCC design or code compliance. Auto mode can only build a detail package when member-specific reinforcement values are already available in the monitor; otherwise it reports missing data and blocks release.

## Test results
- Auto/manual workflow: 33 assertions PASS.
- Existing reinforcement geometry/BBS suite: 34 assertions PASS (beam, column, slab, footing, main-design link and negative cases).
- Monitor visibility/order and current asset/cache references: 18 checks PASS.
- Engineering Companion: 32 assertions PASS.
- Architecture / Mansion: legacy and extended regression suite PASS.
- Styled DXF export: 20 assertions PASS.
- RF intelligence: 5/5 PASS.
- Space environment: 11 assertions PASS.
- Space communications: 21 assertions PASS.
- Voice mail service: PASS.
- Relay server integration: 14 check groups PASS.
- Connectivity lab: 6 assertions PASS.
- VPN bridge: 11/11 PASS.
- JavaScript syntax: 29 files PASS.
- CSS parsing: 24 files, 0 parse errors.
- HTML IDs: 1,680 inspected, 0 duplicates.
- Local HTML asset references: 55 inspected, 0 missing.
- ZIP CRC: checked at release creation.

## Not performed
Live GitHub deployment, end-user browser visual inspection, installed-PWA device test and native AutoCAD open/plot test were not performed in this environment. Automated source and functional tests do not prove construction suitability.
