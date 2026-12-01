# TERRAVEX v93 — Start Here

## Release
**v93 — Automatic BOQ, BBS & Construction Documentation** is a new construction-preparation module mounted inside the existing AI Engineering Workbench.

## Prerequisites
Install the existing TerraVex chain through **v92 — Structural Analysis & Calculation Solver** first (v89, v90, v91, v91.1 and v92). This release is a patch-only addition; it is not a full application ZIP.

## What it adds
- A frame-member geometry take-off from the current v92 model: member centreline length and gross section-envelope volume when a positive section area is available.
- A user-editable BOQ with quantities, wastage allowances and user-entered unit rates, plus priced subtotal and unpriced-row counts.
- A manually populated Bar Bending Schedule (BBS) with bar mark, member/location, shape code, diameter, quantity, cut length, declared steel density, total bar length and theoretical mass.
- Source-file/document register plus user-added drawing, specification, calculation, method-statement and ITP records.
- Editable method-statement notes and a user-recorded inspection/test checklist.
- HTML construction documentation report, print/save-PDF flow, JSON project pack, BOQ CSV and BBS CSV.

## First acceptance workflow
1. Install v93 using `Install-TerraVex-v93.ps1`.
2. Open **Engineering Sector → AI Engineering Workbench** and scroll to **BOQ, BBS & Construction Documentation**.
3. The built-in v92 reference demo is deliberately **not** auto-imported into project BOQ. Click **SYNC V92 FRAME TAKE-OFF** and explicitly confirm if you want a demonstration take-off from that reference example.
4. For a real project, load/build the correct v92 frame model and enter verified supports, member geometry and section properties before syncing its quantities.
5. Enter a unit rate for each BOQ row. Unpriced rows remain unpriced and are excluded from the subtotal. Select the project currency (default BDT).
6. Add BBS marks using verified shape code and cut length. Cut length must already include the project/code-required hook, bend, lap and anchorage allowances.
7. Add controlled documents, complete method-statement notes and record ITP checklist states only when supported by evidence.
8. Generate the HTML report, use Print → Save as PDF if a PDF copy is needed, and export JSON/CSV for record keeping.

## Quantity and reinforcement basis
- Frame length is calculated from v92 node coordinates.
- Gross section-envelope volume is `A_mm² × L_m / 1,000,000` in m³. It is not automatically labelled as concrete, steel or another material volume; it is a geometric envelope only and does not deduct joint overlaps, openings or connection details.
- BOQ cost amount is `quantity × (1 + wastage% / 100) × user-entered rate`.
- BBS theoretical mass is `π × (diameter_m² / 4) × density × total length`. Default density is 7850 kg/m³ and can be changed per BBS row.

## Data retention
The v93 working registers are held in the current browser session. Export the JSON project pack and CSV schedules to preserve them. The patch does not write quantities or schedules back into uploaded CAD files or a server database.

## Engineering boundary
This is documentation and calculation support. It does not classify materials automatically, design reinforcement, determine code-specific BBS cut lengths, fetch live market rates, certify a method statement, verify site inspections, or approve construction. Rates, quantities and BBS inputs require project-specific professional review.
