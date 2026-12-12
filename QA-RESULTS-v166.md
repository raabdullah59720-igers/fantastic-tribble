# TERRAVEX v166.0.0 — QA Results

## Summary

- Automated regression suite: **25 PASS / 0 FAIL**.
- DXF parser validation: **39/39 PASS** using `ezdxf 1.4.4`.
- JavaScript syntax: **3/3 changed JavaScript files PASS** with Node.js `--check`.
- HTML ID audit: **2,238 IDs, 0 duplicates**.
- Full browser startup / user-deployed GitHub Pages acceptance: **NOT RUN**.
- AutoCAD Desktop open/plot round-trip: **NOT RUN**.

## Automated regression cases

1. Source/response mapping, equilibrium, envelope and drift reconciled.
2. Wrong member response ID blocked.
3. Duplicate node response ID blocked.
4. Diagram station ordering and 0-to-L coverage enforced.
5. Equilibrium summary recalculated from raw solver totals.
6. Raw equilibrium residual tampering blocked.
7. Envelope values and governing combinations recalculated.
8. Drift schedule recalculated from nodal displacements.
9. Upstream diagnostic CHECK remains a review state.
10. Master multi-sheet DXF schema and graphic-scale notes checked.
11. Individual A3 sheet model-space extents checked.
12. Unknown sheet ID rejected.
13. SHA-256 manifest binds source, analysis and artifact outputs.
14. Tampered source/response mapping blocks evidence manifest.
15. Undefined source object properties canonicalize consistently with JSON export.
16. Artifact byte changes alter SHA-256 digest.
17. ZIP writer output opened and CRC-checked.
18. ZIP path traversal rejected.
19. R12 / millimetre headers and A3 review title block checked.
20. CSV/HTML retain raw response detail and solver limitations.
21. Individual drawings carry preliminary / engineer review notice.
22. Canonical JSON handles undefined/non-finite values without invalid hash tokens.
23. v166 APIs and release metadata checked.
24. index and service-worker references aligned to v166.
25. Output Command Center integration includes model, analysis, sheets and SHA evidence.

## DXF parser results

A sample model (3 bays, 3 storeys, planar frame; up to 12 user-defined combinations) generated:

- 1 master multi-sheet DXF.
- 38 separate A3 model-space sheet DXFs.
- Total parsed DXF files: **39**.
- DXF version for all files: **AC1009 / R12**.
- `$INSUNITS` for all files: **4 / millimetres**.
- Aggregate parsed model-space entity count: **30,986**.
- Per-file entity range: **45–15,493**.

Parser success establishes file syntactic readability by `ezdxf`; it does not establish AutoCAD Desktop plotting, paper-space layout correctness, drawing completeness, design adequacy or code compliance.

## Known pre-existing source references

The app `index.html` audit found four unresolved historical local resource references. They are outside the scope of this incremental patch and were left untouched:

- `design-output-fidelity-v136.css`
- `design-output-fidelity-v136.js`
- `storm-to-fusion-research-chamber-v123.css`
- `storm-to-fusion-research-chamber-v123.js`

## Engineering release boundary

The workflow verifies source/result consistency for the existing v92 first-order linear-elastic **planar 2D frame** solver. It does not provide full 3D FEM, P-Delta, dynamic/seismic analysis, RCC/steel code capacity, reinforcement, connections, foundation/geotechnical design, MEP/Fire, or native BIM/IFC. The DXFs are preliminary analysis-response documents and require qualified engineering review before real-world use.
