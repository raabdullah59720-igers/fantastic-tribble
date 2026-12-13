# TerraVex v184 — QA Results

## Outcome

**PASS:** cumulative v183 regression and v184-specific tests completed successfully in the local test environment.

## v184-specific tests

| Test group | Result |
|---|---:|
| Static integration / HTML / Service Worker / additive output | 22 / 22 PASS |
| Room layout / constraints / geometry / revision safety | 48 / 48 PASS |
| New v184 DXF parse, audit, save and reopen | 2 / 2 PASS |

The two v184 DXF fixtures: 

- 2D adjacency plan: AC1015, `$INSUNITS=4`, 150 entities, 12 native `DIMENSION` entities, zero ezdxf audit errors, save/reopen passed.
- 3D room zoning: AC1015, `$INSUNITS=4`, 152 entities, 150 `3DFACE` entities, no `3DSOLID`, zero ezdxf audit errors, save/reopen passed. This is an open surface mesh, not a closed solid/BIM model.

## Cumulative v183 regression rerun against v184 patch

| Suite | Result |
|---|---:|
| v171 CAD master regression | 41 / 41 PASS |
| v170 discipline detailing regression | 40 / 40 PASS |
| v172 architectural geometry regression | 39 / 39 PASS |
| v183 unified design development regression | 53 / 53 PASS |
| v183 static integration regression | 13 / 13 PASS |
| v183 DXF parser round-trip fixtures | 50 / 50 PASS |

The earlier tests that asserted an exact v183 Service Worker cache name were updated to expect the v184 cache name; no product feature assertion was removed.

## Combined evidence

- Automated assertions: **256 / 256 PASS** (186 cumulative assertions + 70 v184-specific assertions).
- DXF round-trip files: **52 / 52 PASS** (50 cumulative fixtures + 2 v184 fixtures).
- JavaScript syntax: **17 / 17 JS files pass `node --check`**.
- Static HTML: **2,262 IDs; zero duplicate IDs**.
- Patch files: **29 total; 23 ADD, 6 REPLACE, 0 DELETE**.
- Output integration: new v184 step `22.96`, folder `14-INTELLIGENT-ROOM-LAYOUT-v184/`; prior v169/v170/v171/v172/v183 steps remain present.

## What was specifically tested

- Room target-area preservation, overlap and footprint-boundary checks.
- Required / preferred / forbidden adjacency.
- Connected shared-boundary graph.
- SOUTH/NORTH/EAST/WEST entry transform.
- Room minimum width/depth and corridor planning threshold.
- Invalid units, non-rectangular footprint, stale revision, duplicate room ID, unknown adjacency reference and excessive room count.
- Conflicting required and forbidden adjacency rejection.
- Door access remains `NOT VERIFIED` without explicit door openings; `requireDoorAccess` fails closed.
- Existing geometry is not silently replaced; existing openings are not discarded.
- Current geometry analysis, stale geometry rejection and exact optimizer fingerprint matching.
- HOLD DXF when room geometry is unavailable.
- R2000/mm DXF output, native 2D dimensions and explicit 3DFACE open-mesh classification.
- Service Worker caching, script order, output step order, additive path and collision protection.

## Not performed / not claimed

- Live GitHub Pages deployment acceptance.
- Browser GUI startup / interactive use in a real deployed page.
- AutoCAD Desktop open, plot, print or DWG conversion acceptance.
- Architectural code compliance, fire egress, accessibility or construction approval.
- Irregular/curved footprint optimizer validation.
- Overall 90%+ engineering accuracy.

The room generator is a deterministic heuristic for axis-aligned rectangular footprints and rectangular room packing. All automatic layouts are schematic and require architect review.
