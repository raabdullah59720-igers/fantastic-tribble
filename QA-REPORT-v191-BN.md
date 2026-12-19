# TERRAVEX v191 · QA Report

**Scope:** Design selector integration, combined structural + architectural CAD automation, automated drawing checks/annotations bridge, output-pack inclusion, field-package compatibility, legacy feature preservation.

## Automated checks · PASS

- JavaScript syntax: ৭টি changed/new runtime JS files `node --check`-এ PASS.
- Structural Studio v189.1: ৭টি category; ৭টি DXF; ১৬টি artifacts; R2000/mm; ২০টি native dimensions; v186 audit hard failures ০; selected-design/model-revision stale gate PASS.
- Structural construction detail v188 regression: ৭টি detail DXF; ২৩টি native dimensions; ৪৬৪ entities; hard DXF audit failures ০.
- Architectural Studio v190: ১৩টি category; ১৩টি DXF; ১৩টি fixture sheet-এ generated geometry; ২৮টি artifacts; ২৩টি native dimensions; ৩৩২ entities; hard DXF audit failures ০; stale-design gate PASS.
- Integrated CAD pack runtime: ৪৮টি ZIP entries; ৭টি structural + ১৩টি architectural DXF; stale-design gate PASS.
- Complete Field Package: ১৫৩টি files; ৭টি structural + ১৩টি architectural CAD Studio sheets included; build completes.
- Field-package DXF compatibility: AC1009/R12 legacy validation retained; AC1015/R2000 accepted; millimetre metadata works; conflicting units rejected.
- Legacy static integration suites: v183 ১৩/১৩, v184 ২৩/২৩, v185 ২২/২২ PASS.
- Unified design-development regression: ৫৩/৫৩ PASS.
- Existing HTML static IDs: baseline ২,২৬৫; patch ২,২৬৬; removed IDs ০; duplicate IDs ০.
- Existing script/style references: removed JS references ০; removed CSS references ০.
- Service Worker: cache v209; new runtime files included; existing required shell entries preserved.

## Complete Field Package DXF audit

Latest seeded package: ১৫৩ entries; ZIP CRC check clean. CAD Studio output থেকে ২০টি DXF audited:

- ৭ structural + ১৩ architectural sheets.
- সব ২০টি AC1015 / R2000.
- সব ২০টি `$INSUNITS=4` (millimetres).
- ২৩৭ model-space entities; ৬ native DIMENSION entities.
- `ezdxf` audit errors ০; referenced-but-undeclared layers ০.

## Not verified in this environment

- Chromium headless browser launch বারবার timeout করেছে; তাই end-to-end visual/UI browser test PASS দাবি করা হচ্ছে না।
- AutoCAD desktop open/plot/save-roundtrip test করা হয়নি।
- Engineering code compliance, load analysis, geotechnical capacity, rebar adequacy ও construction suitability এই software QA-এর আওতায় certify করা হয়নি।

**QA conclusion:** Available source-level, runtime fixture, ZIP-generation, CAD parser/audit ও regression tests passed. Browser visual verification এবং desktop CAD verification বাকি; এই সীমাবদ্ধতার কারণে patch-টিকে fully browser/AutoCAD certified বলা হচ্ছে না।
