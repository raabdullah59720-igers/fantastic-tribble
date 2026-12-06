# Devil's Advocate Review — v137.1

## What could still go wrong
- Browser cache may continue serving old `advanced-workbench.js`; this release bumps the service-worker cache key and script query version, but the deployed app still needs a successful SW activation and hard refresh.
- If a footprint is too narrow/concave for a stair, core, site block or three MEP/system blocks, the generator omits that component and exposes a fit warning. This is safer than drawing it in a void, but it requires manual design completion.
- A shape selection can be correct while a separate Building Concept preview has not yet been committed to the Output Pack. Preview and committed design remain distinct states.
- The live 3D fallback can show the footprint and concept profile without proving native WebGL rendering works on every GPU/browser.
- The generated profiles/plan details are conceptual. They are not reinforcement, member sizes, fire egress, accessibility, soil-supported foundation or certified construction details.

## Why the fix does not force a rectangular concept
A rectangular overlay may appear stable but would fill L/U/H/C notches and violate the selected footprint. The v137.1 generator uses the chosen polygon as the governing boundary and only places internal items where the whole placement fits. If it cannot fit, it raises an omission warning.

## Required post-deployment check
Test at least one regular shape and the L, U, H and C footprints in desktop Chrome/Edge. Change shape repeatedly, then select a Building Concept, check both monitor and plan, and export 2D/3D DXF. Confirm the browser uses native WebGL when available and observe the fallback status when unavailable.
