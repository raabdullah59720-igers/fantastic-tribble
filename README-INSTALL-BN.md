# TERRAVEX · Live Monitor ↔ Design Output Parity Upgrade v148

## এই patch কী করে

এই cumulative patch-এ আগের v147 Engineering Live Output Centre replacement এবং v148 monitor-to-output fidelity update একত্রে আছে। নতুন panel-এর existing 3D/2D renderer, control, selected-design context, Composition Basket, Generate Output Pack ও report/export flow বজায় রেখে monitor detail register এবং একই model revision-ভিত্তিক output evidence যোগ করা হয়েছে।

## Installation

1. বর্তমান GitHub repository-র একটি backup/commit রাখুন।
2. ZIP extract করুন।
3. `PATCH` folder-এর ১১টি file repository root-এ একই নামের file-এর উপর replace/upload করুন।
4. অন্য কোনো project file delete বা rename করবেন না।
5. GitHub-এ commit/push করুন এবং Pages deployment শেষ হলে browser-এ hard refresh দিন। Service worker cache v148-এ bump করা আছে।

## PATCH files

| File | কাজ |
|---|---|
| `advanced-workbench.js` | Live monitor source geometry, display-line overlays, dimensions ও current model revision provenance |
| `site-plotting-animation-studio-v120.js` | v147 panel migration compatibility |
| `site-plotting-animation-studio-v118.js` | v147 panel migration compatibility |
| `sw.js` | v148 cache ও নতুন required assets |
| `index.html` | v148 release marker, script/style loading ও cache-busting |
| `site-plotting-animation-studio-v119.js` | v147 panel migration compatibility |
| `footprint-live3d-shape-visual-repair-v132.js` | v147 live 3D shape visual repair integration |
| `advanced-workbench.css` | Engineering Live Output Centre panel styles |
| `engineering-output-command-center-v143.js` | Output Pack fingerprint ও monitor-linked artifact integration |
| `live3d-output-fidelity-v148.js` | Detail register, monitor snapshot, geometry/DXF/2D plan/SVG/report evidence |
| `live3d-output-fidelity-v148.css` | Responsive monitor detail register styling |

## Important limits

- 3D DXF preserves the current valid monitor mesh triangles and displayed line segments; RGB colours are approximated to AutoCAD indexed-colour layers. WebGL lighting, shaders and camera appearance are not pixel-identical CAD entities.
- Room partition detail is exported only when the currently selected model supplies a fresh, valid room/floor programme. Missing room geometry is marked HOLD, not fabricated.
- Styles without linked drawable geometry/solver data are held rather than replaced with invented engineering results.
- This is a conceptual design/output consistency upgrade, not a survey, code-compliance, structural, MEP or construction certification.
- Chromium native-WebGL visual smoke test and live GitHub Pages deployment were not verified in this execution environment.

See `QA-REPORT-v148-BN.md` for test scope and results.
