# TERRAVEX v96 — Start Here

## Upgrade name
**Advanced Engineering Material Intelligence & Section Selection System**

## What this patch adds
A separate section/material workspace is mounted inside the existing `AI-Assisted Engineering Design & Construction Preparation System` (`#page-aecworkbench`). It adds:

1. A searchable section catalogue with a property table and schematic profile preview.
2. Material-grade reference records, including thickness-banded `fy`/`fu` values.
3. Side-by-side section property comparison.
4. A parametric idealized sharp-corner I-section calculator.
5. Assignment of selected section `A`, `Ix` or `Iy`, depth and material `E` to actual v92 frame members, followed by a v92 solver run.
6. A section mass / user-supplied BDT rate scenario preview.
7. Section/material report, assignment CSV and library JSON exports.

## What is bundled
- One AISC W21X44 section reference record, marked `REFERENCE_RECORD_VERIFY_BEFORE_USE`.
- Twelve EN 1993-1-1:2022 Table 5.1 steel-grade reference entries from S235 through S700. Missing thickness-band values remain unavailable rather than being guessed.
- CSV and JSON import templates for user-verified SI section catalogues and material records.

## Important scope boundary
The full AISC Shapes Database is **not** bundled. AISC publishes its Shapes Database v16.0 as an Excel workbook containing U.S. customary and metric data. Export the metric sheet to CSV, map the required fields to the supplied SI template, inspect the units, and import the CSV or a conforming JSON file. This v96 import path does not parse `.xlsx` directly. See AISC's official Shapes Database page: https://www.aisc.org/aisc/publications/steel-construction-manual/shapes-database-v160/.

## Before installation
Install the prior TerraVex upgrades through v95, back up your repository, then follow `INSTALLATION_AND_ROLLBACK_V96.md`.

## Engineering limitations
- v92 receives only `E_GPa`, `A_mm2`, selected-axis `I_mm4`, and `depth_mm` for its 2D linear-elastic frame solver.
- `fy` and `fu` are stored in the material library and assignment ledger only. v92 does not run steel code checks, member resistance, buckling, lateral-torsional buckling, connection, fatigue, fire, or serviceability code verification.
- Catalogue comparison is a section-property comparison, not substitution approval.
- Weight/cost preview applies one selected section's kg/m to the selected frame-member lengths and a user-entered BDT/tonne rate. It is not a mixed-section BOQ or supplier quotation.
- User-imported records are not certified by TerraVex. Verify catalogue editions, units and source records before use.
