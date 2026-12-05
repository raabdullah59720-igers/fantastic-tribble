# TERRAVEX APEX v128 — Footprint Geometry VVIP Upgrade

## প্যাকেজের ধরন

এটি **upgrade/patch only** — Full App ZIP নয়। এটি cumulative TERRAVEX v127 release-এর ওপর তৈরি। v127 এবং তার আগের প্রয়োজনীয় upgrade dependencies আগে থেকেই install করা থাকতে হবে। Original baseline ZIP-এর ওপর একা এই patch install করবেন না।

## কী যুক্ত হয়েছে

`03 · Plot / footprint geometry` selector-এ ৩৬টি নতুন footprint geometry যুক্ত হয়েছে। আগের `Rectangle`, `Square`, `Circular`, `Triangular`, `Pentagonal`, `Octagonal` এবং `None` option রাখা হয়েছে। নতুন selector-এ মোট ৪৩টি unique option আছে: ৬টি আগের geometry + ৩৬টি নতুন geometry + `None`।

নতুন geometry-গুলো:

1. Ellipse / oval
2. Hexagon
3. Heptagon
4. Nonagon
5. Decagon
6. Dodecagon
7. 15-sided polygon
8. 16-sided polygon
9. 18-sided polygon
10. 20-sided polygon
11. 24-sided polygon
12. 30-sided polygon
13. Trapezoid
14. Parallelogram
15. Rhombus / diamond
16. Kite
17. Semicircle / semi-ellipse
18. Quarter-circle / quarter-ellipse
19. D-shaped
20. Capsule / stadium
21. Rounded rectangle
22. Chamfered rectangle
23. Sector / fan
24. L-shaped
25. T-shaped
26. U-shaped
27. H-shaped
28. C-shaped
29. E-shaped
30. F-shaped
31. I-shaped
32. Cross / plus-shaped
33. Stepped rectangle
34. Offset L / corner wing
35. Double-wing
36. Arrowhead / directional

### Dimension behaviour

- Regular polygons (hexagon through 30-sided polygon) use **equal-side geometry** and a single side-length input. They are not stretched into non-regular polygons to match a typology aspect ratio.
- The other new shapes use overall X × Y extents. Their outline may be proportionally stretched to those extents.
- Curved shapes named semi-ellipse / quarter-ellipse make the scaling explicit.
- Concave footprints use a shape-safe single-axis band zoning method for schematic floor-plan zones.

## Files to install

GitHub repository root-এ ZIP extract করে নিচের actions অনুসরণ করুন:

| Action | File |
|---|---|
| REPLACE | `index.html` |
| REPLACE | `sw.js` |
| REPLACE | `advanced-workbench.js` |
| REPLACE | `architecture-form-studio.js` |
| ADD | `footprint-geometry-library-v128.js` |

অন্য কোনো file delete বা replace করবেন না। বিশেষ করে `app.js`, TABGES, Structural, RCC, Steel, Geotechnical, BIM, CAD, MEP, Fusion, Site Plotting এবং v125–v127 background modules স্পর্শ করার প্রয়োজন নেই।

## Install sequence

1. Current v127 app-এর `index.html`, `sw.js`, `advanced-workbench.js` এবং `architecture-form-studio.js` backup নিন।
2. উপরের চারটি REPLACE file repository root-এ overwrite করুন।
3. `footprint-geometry-library-v128.js` নতুন file হিসেবে repository root-এ ADD করুন।
4. GitHub Pages deployment সম্পন্ন হতে দিন।
5. App reopen করে hard refresh (`Ctrl + Shift + R`) দিন। PWA installed হলে service-worker update সম্পন্ন হওয়ার পর app reload করুন।
6. Engineering Studio → `03 · Plot / footprint geometry` খুলে নতুন grouped options দেখুন।
7. একটি regular polygon নির্বাচন করলে dimension A হবে side length; dimension B derived/disabled থাকবে। অন্য নতুন shape নির্বাচন করলে overall X এবং Y extents থাকবে।

## Important limits

- এই selector single closed boundary / single contour সমর্থন করে। Internal courtyard holes, multiple disconnected polygons, arbitrary cadastral boundary এবং automatic DXF footprint import এই patch-এর scope নয়।
- নতুন footprint geometry 2D/3D concept massing, schematic zone clipping এবং existing DXF/SVG/report generation workflow-এ পাঠানো হয়। এটি structural adequacy, code compliance, legal parcel boundary, room-by-room planning বা construction approval প্রমাণ করে না।
- Auto dimensions typology assumptions। বাস্তব project-এর জন্য surveyed/user-entered dimensions ও professional review প্রয়োজন।
