# Start here — TERRAVEX v90

**This patch requires TERRAVEX v89 to be installed first.** It adds interactive faceted 3D prism generation and synchronized 2D/3D selection/editing to the existing AI Engineering Workbench.

Recommended path: extract this ZIP, back up your v89 repository, then run `Install-TerraVex-v90.ps1` from PowerShell with `-ProjectRoot` set to the TerraVex repository root. The script verifies the v89 markers, saves backups, updates the index/service worker/CAD API and copies the two v90 assets.

After deployment, use a small ASCII DXF with one closed planar outline. Select the path, enter its intended height, click **CREATE 3D SOLID**, and test orbit, section clipping, 2D/3D selection, mesh export and the 3D report.

Do not interpret generated prism volume as structural adequacy, construction approval or material take-off. The uploaded DXF itself is not modified; generated solids are session data until exported.
