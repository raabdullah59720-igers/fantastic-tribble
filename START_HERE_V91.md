# TERRAVEX v91 — Start Here

## Release
**BIM & Advanced 3D Clash Detection** for the existing AI Engineering Workbench.

## Important prerequisite
Install **TerraVex v90 — 3D Solid Modeling & Synchronized Monitors** first. This patch expects the v90 file `engineering-solid-model-engine-v90.js` and its v90 script/style references to be present. It does not include or replace the complete application or the previous v89/v90 engines.

## Recommended Windows installation
1. Extract this patch ZIP into a folder.
2. Back up or branch your existing TerraVex repository.
3. Open PowerShell in the extracted patch folder.
4. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\Install-TerraVex-v91.ps1 -ProjectRoot "C:\path\to\your\TerraVex-repository"
```

5. Commit the changed files to the same GitHub Pages branch and hard-refresh the app.
6. Open **Engineering Sector → AI Engineering Workbench**. Generate at least two v90 3D solids, then use the new **BIM & Advanced 3D Clash Detection** monitor.

The installer creates a timestamped backup of the three existing files it modifies. Read `INSTALLATION_AND_ROLLBACK_V91.md` before running it.

## What v91 actually screens
- Current v90 generated prism meshes only.
- AABB sweep broad phase.
- Triangle-mesh surface contact/intersection screening.
- Ray-cast containment screening for one mesh fully inside another.
- AABB lower-bound clearance candidates using a user-entered threshold.
- Issue register, pair details, 3D bounding-box highlighting, JSON/CSV export and an HTML report.

It is not a general IFC/BIM/MEP coordination engine, arbitrary B-rep collision solver or engineering approval tool. Read the limitations in the QA report.
