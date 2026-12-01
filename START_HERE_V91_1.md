# TERRAVEX v91.1 — Independent 3D Monitors

## Release goal
Adds two separate, synchronized, interactive 3D viewports to the existing AI Engineering Workbench:

1. **LIVE 3D MODEL MONITOR** — renders all current v90 prism meshes, with object focus, object selection, independent orbit/zoom/pan, perspective/orthographic projection, wireframe and an independent Z-section plane.
2. **LIVE 3D CLASH VISUALIZATION MONITOR** — isolates the selected v91 clash issue's Object A and Object B in a different canvas, with its own camera, projection, section plane, wireframe and full-screen control. Object A is orange; Object B is cyan.

Both monitors use the same current v90 solid registry. Their camera and section settings are intentionally independent. Model changes refresh both views. A model change invalidates the v91 clash report; rerun the v91 clash screen before selecting a new clash pair.

## Prerequisite
Install **v90 3D Solid Modeling** and **v91 BIM & Advanced 3D Clash Detection** first. This patch adds a refinement to v91; it does not include the v90 or v91 engines or the complete application.

## Install
Extract this patch and run `Install-TerraVex-v91-1.ps1` with the repository root. Read `INSTALLATION_AND_ROLLBACK_V91_1.md` first.

## Acceptance test
1. Create at least two current solids with v90.
2. Open AI Engineering Workbench and scroll to the new Independent 3D Engineering Monitors section.
3. Rotate, pan, zoom, change projection and enable section clipping in Monitor A.
4. Confirm the camera and section of Monitor B do not change.
5. Run v91 clash screening and select one issue.
6. Confirm Monitor B shows only the selected Object A/B pair (orange/cyan).
7. Orbit and section Monitor B. Confirm Monitor A retains its own camera/section state.
8. Edit or regenerate a solid. Both model views should refresh, and old clash findings should be cleared or rejected until v91 screening is rerun.
