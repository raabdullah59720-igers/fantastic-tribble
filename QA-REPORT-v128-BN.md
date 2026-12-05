# TERRAVEX v128 — QA & Devil's Advocate Report

## Scope

`03 · Plot / footprint geometry`-তে ৩৬টি নতুন single-contour geometry সংযোজন। Existing six geometry এবং `None` option সংরক্ষণ। Geometry pipeline: auto assumptions → manual dimensions → calculateScenario → floor-plan zoning → Architecture Form comparison → SVG / 2D DXF / 3D DXF / HTML report.

## Results

| Test | Result |
|---|---:|
| Existing selector + new options | 43 unique options; no duplicate values |
| New geometry catalog | 36 / 36 validated |
| Combined existing + new end-to-end engine runs | 42 / 42 PASS |
| Manual dimension calculations for new shapes | 36 / 36 PASS |
| Regular polygon equal-side verification | 11 / 11 PASS |
| Polygon self-intersection / validity (Shapely geometry audit) | 36 / 36 valid; 0 invalid |
| Schematic zones: valid, inside footprint, non-overlapping | 36 / 36 shapes; 0 issues |
| Existing geometry compatibility vs v127 source | 7 / 7 PASS (six geometries + None) |
| Architecture shape comparison candidates | 42 candidates |
| SVG / DXF / Plan DXF / HTML report generation in Node VM | 42 / 42 PASS |
| JavaScript syntax checks | PASS |
| HTML duplicate IDs | 0 (2,077 IDs checked) |
| Service-worker required shell assets in assembled v127 tree | 140 / 140 present |
| ZIP archive integrity | PASS (`unzip -t`) |

### Existing geometry preservation method

The v127 baseline version of `advanced-workbench.js` was run separately against v128 using the same deterministic project inputs. For Rectangle, Square, Circle, Triangle, Pentagon, Octagon and None, `dimA`, `dimB`, plot area, perimeter, footprint, GFA, FAR, height, coverage, site polygon coordinates, layout style and zone count remained equal within numeric tolerance.

## Implementation notes

- New regular polygons use uniform scaling and explicit side-length input, preserving equal edge lengths. They are not distorted to match the building typology aspect ratio.
- Other extended outlines use X/Y extents and their calculated polygon area coefficient.
- Concave outlines use shape-safe one-axis zone bands. Geometry tests confirmed zones are valid, remain within the footprint and do not overlap in the tested default arrangement.
- The `None` option remains unchanged.
- Architecture Form shape comparison reuses the same geometry library, so new shape recommendations do not fall back to an octagon proxy.

## Not verified in this environment

- A live Chrome / Edge UI session, GPU/WebGL appearance and user interaction were not completed.
- DXF files were generated and checked as text output in a Node runtime; opening them in AutoCAD / other desktop CAD software was not performed.
- Real cadastral survey, local authority rules, building setbacks, room-by-room layout, structural analysis and code compliance are outside this footprint-shape patch.

## Limitations / Devil's advocate

1. Single-contour only: courtyard voids and multi-part footprints are not supported by this selector.
2. Concave band zoning is schematic; it is not an architected room/corridor/egress design.
3. X/Y scaling changes angles and exact Euclidean form of non-regular outlines. Labels use generic shape families; exact site geometry must come from survey/CAD inputs.
4. Regular polygon mode uses side length and preserves equal sides; derived bounding dimensions are not independent inputs.
5. A successful geometry/export test is not a construction release or professional design approval.

## Release recommendation

Patch is suitable for repository integration after applying cumulative v127 prerequisites. Test in the deployed Chrome/Edge PWA before using the new shapes in project deliverables. Keep the original v127 backup for rollback.
