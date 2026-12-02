# TERRAVEX v99 — Start Here

## Release
**v99 — Advanced Foundation, Geotechnical & Soil–Structure Interaction Engine**

## What this adds
A separate Foundation & Geotechnical workspace that mounts inside the existing `AI Engineering Workbench` page. It does not replace the existing CAD, 3D, clash, structural solver, steel or RCC modules.

### Included work areas
1. Shallow / combined footing service-load pressure and simplified stability screening.
2. Geotechnical site investigation / borehole and soil profile evidence register.
3. Immediate settlement elastic screening and normally consolidated 1D primary consolidation calculation.
4. User-supplied axial pile group capacity aggregation screen.
5. Foundation geometry quantities, preliminary straight-bar quantity take-off and editable BDT rates.
6. Independent 2D plan and interactive simplified 3D footing-block preview.
7. HTML report, JSON project export, BOQ CSV and preliminary BBS CSV.

## Critical boundary
This is a **transparent engineering screening and quantity-preparation module**, not a BNBC 2020 code-compliance engine, complete geotechnical design suite, construction approval or substitute for a site-specific geotechnical report. Soil strength, groundwater, allowable bearing pressure, settlement criteria and pile resistances are not inferred from SPT/CPT or soil descriptions. Enter traceable project data.

## Prerequisites
The target TerraVex repository must already have the Engineering Workbench chain installed through **v98** (v90–v98), including:

- `index.html` with `id="page-aecworkbench"`
- `sw.js` with v98 RCC shell entries/cache marker
- `engineering-structural-analysis-engine-v92.js`
- `engineering-rcc-design-verification-v98.js`
- `engineering-rcc-design-verification-v98.css`

## Install
1. Back up or branch your current repository.
2. Extract this patch ZIP into a local folder.
3. Open PowerShell in the extracted folder.
4. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v99.ps1 -ProjectRoot "C:\path\to\TerraVex"
```

5. Review the installer output and confirm it reports the backup directory.
6. Commit and push the changed `index.html`, `sw.js`, and new v99 CSS/JS files to the same GitHub Pages branch.
7. Wait for the normal GitHub Pages deployment, then hard-refresh the site (`Ctrl + Shift + R`).
8. Open **Engineering Sector → AI Engineering Workbench → Foundation & Geotechnical**.

Do not upload the ZIP itself to GitHub expecting it to unpack. The installer copies only the two runtime assets and adds their references to the existing source.

## First acceptance test
Use a small illustrative example only:

- Footing: 2.0 m × 2.0 m × 0.5 m
- Service vertical load: 1,000 kN
- Horizontal loads and moments: zero
- User-entered allowable pressure: 300 kPa (not a real soil recommendation)
- Allowable pressure source: `QA-GTR-REFERENCE`
- Load reference: `QA-SLS-01`
- Immediate settlement enabled: qnet = 100 kPa, B = 2 m, Es = 10,000 kPa, Iq = 1
- Allowable settlement: 25 mm
- Site reference: `QA-SOIL-REPORT`
- BOQ rates can be entered for test only.

Run the foundation review, verify the 2D/3D preview, export the HTML report, JSON, BOQ CSV and BBS CSV. This test demonstrates module operation, not an actual foundation design.

## Package files
- `engineering-foundation-geotechnical-v99.js`
- `engineering-foundation-geotechnical-v99.css`
- `Install-TerraVex-v99.ps1`
- QA test scripts and release documentation.
