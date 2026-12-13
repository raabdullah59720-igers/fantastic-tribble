# QA Results — Consolidated Engineering CAD Detailing v170.0.0

## Executed checks

| Check | Result |
|---|---:|
| Discipline detailing automated tests | 39 / 39 PASS |
| Synthetic DXF fixture files parsed with ezdxf 1.4.4 | 20 / 20 PASS |
| DXF version | AC1009 / R12 for all 20 |
| DXF unit header | `$INSUNITS=4` (millimetres) for all 20 |
| DXF parse errors | 0 |
| Changed + added JavaScript syntax checks | 14 / 14 PASS |
| `index.html` element IDs | 2,262 total; 2,262 unique; 0 duplicates |
| Repository patch comparison | 16 ADD + 6 REPLACE; 0 deleted |

The 39 automated tests cover current model revision gate, room-bundle provenance, façade/window schedule reconciliation, explicit HOLD sheets, stale source rejection, representative frame and isolated footing screening, user-entered rebar takeoff, pile drawing only with explicit positions, output uniqueness, DXF R12/mm headers, finite geometry, evidence/coverage registers, index load order, Service Worker shell wiring and preservation of existing v169/v166 output integrations.

## Important inherited source gaps

The full source index includes unresolved local references to `design-output-fidelity-v136.css` and `design-output-fidelity-v136.js`. The Service Worker also references seven `LEGAL/*.md` files absent from the supplied archive. These inherited assets are outside this CAD detailing patch and were not silently fabricated or changed. The index has 2,262 unique IDs, but that does not prove the app has no runtime issues.

## Not performed / not proven

- Full GitHub Pages deployment or browser interaction acceptance.
- AutoCAD Desktop open, visual review, plotting or printer test.
- Native associative dimension/paper-space acceptance.
- IFC/RVT/BIM round-trip.
- Full 3D FEM / complete RCC, steel, geotechnical, MEP or fire code compliance.
- Construction approval or licensed engineer sign-off.
- Overall 90%+ engineering accuracy.

Automated tests demonstrate only the specific software/fixture checks listed above. Source-derived room plans are schematic area-programme diagrams. Stair/lift, representative frame, isolated footing and user-entered BBS outputs retain their explicit preliminary/input-only classification. Unsupported details are emitted as HOLD sheets and gap records.
