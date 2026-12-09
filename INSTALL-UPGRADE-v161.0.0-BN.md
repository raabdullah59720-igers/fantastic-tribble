# Installation Guide — TERRAVEX v161.0.0

## Upgrade type

- Package: `TERRAVEX-v161.0.0-APEX-GEOSPATIAL-INTELLIGENCE-UPGRADE.zip`
- Target: current TerraVex app with v160.0.1 Output Hotfix and its prior engineering dependencies already installed.
- Delivery: incremental patch only.
- Application files in `PATCH/`: **5** (well below 99).

## Before upload

1. Open the GitHub repository for the deployed TerraVex app.
2. Create a backup commit or download a backup of the current branch.
3. Confirm that the repository contains the existing v160.0.1-era dependencies referenced by the current `index.html`, including the shared external-library loader and Live 3D / Field Engineering modules.

## GitHub upload steps

Extract the ZIP. Open the `PATCH/` folder. Upload exactly these five files to the repository root:

| File | Action |
|---|---|
| `index.html` | Replace existing |
| `app.js` | Replace existing |
| `sw.js` | Replace existing |
| `terravex-apex-geospatial-v161.js` | Add new |
| `terravex-apex-geospatial-v161.css` | Add new |

Do **not** upload the outer ZIP itself. Do **not** upload `DOCS/` or `QA/` into the application root. Do not create a nested `PATCH/` directory inside the live site.

Commit the five files and wait for the GitHub Pages deployment to finish. Then open the site over HTTPS and hard-refresh with `Ctrl+Shift+R`. The service-worker cache name has been advanced to v161.0.0 to prevent reuse of the previous shell cache.

## First-run use

1. Open **APEX Satellite Engineering** from the Engineering Sector navigation.
2. Upload a supported ASCII `.dxf` file (maximum 40 MB).
3. Check the detected DXF units and geometry summary. If the drawing does not declare units, choose the correct unit manually.
4. Select a location through search, map click, manual WGS84 latitude/longitude, or **Use my GPS**. GPS requires a user gesture, browser permission and a secure HTTPS context.
5. Choose approximate placement for visual preview, or enter matching DXF-to-ground control points and run the control-point fit. Check the reported residual and do not treat visual placement as survey control.
6. Optionally load the regional terrain grid, run preliminary drainage screening, or search Sentinel scene catalogues.
7. Use **Download geospatial package** to download the DXF and supporting metadata.
8. Use **Share context with existing 3D** only when the existing Live 3D model is current and its footprint safely matches the uploaded geometry.

## Rollback

Restore the three replaced files (`index.html`, `app.js`, `sw.js`) from the backup commit and delete the two added `terravex-apex-geospatial-v161.*` files. Commit and redeploy. If the browser continues showing the newer shell, hard-refresh or clear the site's cached service-worker data after rollback.

## Requirements and external dependencies

- The app must be served over HTTPS for browser GPS permission.
- Leaflet and Three.js are loaded lazily through TerraVex's existing `external-library-loader.js`.
- Map imagery/geocoding/terrain/catalogue requests require internet access and may be restricted by provider availability, CORS, rate limits or terms.
- This patch does not add backend credentials or paid provider keys.
- If an external library or provider is unavailable, the panel reports a degraded status; it must not invent satellite data.
