# TERRAVEX v158.0.2 — Independent Re-Audit & QA Report

**Source baseline:** `fantastic-tribble-main (25).zip`  
**Patch:** `TERRAVEX v158.0.2 Field Engineering Sheets`  
**Audit date:** 8 December 2026

## Executive result

**Core export pipeline: PASS in the supplied Node/virtual-DOM test harness.**  
**Real hosted-browser run: NOT VERIFIED in this environment.**  
**Autodesk desktop opening/plotting: NOT VERIFIED.**  
**Construction-ready / IFC status: NOT ACHIEVED.**

The patch extends the existing Complete Field Package action. It does not add a duplicate panel or change existing HTML element IDs.

## Scope actually changed

- Added `engineering-field-construction-sheets-v158.js` (v158.0.2).
- Updated `index.html` script loading/cache-busting reference.
- Updated `sw.js` shell cache and required asset list.
- Extended `field-design-input-bridge-v149.js` so its live snapshot can feed the new field sheets, sheet index and level schedule.
- Extended `engineering-output-command-center-v143.js` to include the companion field outputs in the existing Field Package export.

Static comparison found **2,095 HTML IDs in the baseline and 2,095 in the patched application, identical in the same order**. No existing panel ID was deleted, duplicated or reordered.

## Tests and observed results

### 1. JavaScript syntax

``node --check` passed for all four application JavaScript/service-worker files and all three QA scripts.

### 2. Field-sheet engine unit/regression test

Passed:

- 12 discipline sections indexed.
- 199 DXF entities in the fixture output (134 TEXT and 65 LINE).
- 8 explicitly named drawing layers (plus DXF default layer 0 in parsers).
- 10-storey fixture: 11 relative levels including L00 model origin.
- 100-storey regression: 101 level rows including origin; L100 elevation 360.000 m for the supplied synthetic 3.6 m floor-to-floor input.
- Regression for adjacent-assets/handover false matching: PASS.
- Populated handover asset register reports `INPUTS CAPTURED - NOT VERIFIED`; without handover input, it reports `NOT RECORDED / REVIEW REQUIRED`.

### 3. Input bridge integration test

Passed using a controlled DOM/input fixture:

- 15 supplied engineering input controls captured.
- Password and API-token fields excluded.
- A coordinate explicitly inside the test plot accepted as a spatial marker.
- A coordinate outside the test plot blocked.
- 9 companion artifacts produced by the bridge (input manifest, schedules, report, input-register DXF, field-sheet DXF, sheet index JSON and relative-level CSV).
- Values such as the entered soil bearing capacity, construction method and utility capacity were present in the test-generated registers/sheets.
- Live monitor overlay fixture received 42 marker-line values.

This test proves the bridge's capture/build functions against a controlled fixture; it is not a real-browser interaction test.

### 4. Full Field Package generation

The existing output-centre path completed in the Node virtual-runtime harness:

- Status: `Complete Field Package downloaded`.
- Progress: 100%.
- ZIP size: approximately 873,050 bytes in the final run.
- ZIP integrity: passed (`zipfile.testzip() == None`).
- Actual archive entries: 29.
- Test model: 10 storeys, 52 m × 29 m input dimensions, 3.6 m floor-to-floor, 35% coverage.
- Gap register: 45 entries.

**Important test-harness limitation:** the virtual-runtime harness does not instantiate the full production HTML input DOM. Consequently the final ZIP created by that particular runtime test has an empty all-building-input CSV and zero source fields in its discipline register. Do not interpret that as proof that a live user's fields are absent. The separate input-bridge fixture test above verifies the field capture path with 15 entered values. Real hosted-browser end-to-end field capture remains unverified here.

### 5. DXF parser audit

The final runtime ZIP was extracted and opened with `ezdxf 1.4.4` for independent structural parsing. All tested DXF files reported **0 parser audit errors and 0 repair/fix actions**:

| DXF | DXF version | Units | Modelspace entities | Layers | Audit errors / fixes |
|---|---:|---:|---:|---:|---:|
| Master 2D/3D CAD | AC1009 / R12 | metres (`$INSUNITS=6`) | 548 | 23 | 0 / 0 |
| Field Engineering Sheets | AC1009 / R12 | mm (`$INSUNITS=4`) | 195 | 9 | 0 / 0 |
| Field Design Input Register | AC1009 / R12 | metres | 40 | 3 | 0 / 0 |
| Live monitor selected floor plan | AC1009 / R12 | header units not set | 70 | 14 | 0 / 0 |
| Live monitor 3D style DXF | AC1009 / R12 | header units not set | 4,299 | 10 | 0 / 0 |

Parser success does not certify that AutoCAD/Revit will render every font, lineweight, layout or plot setting identically. Autodesk desktop verification was not performed.

### 6. Existing 3D style/floor output parity regression

The virtual-runtime regression iterated 16 visual styles and 11 individual floors for the 10-storey fixture. Ten styles had exportable geometry. Six were honestly held because their source models were not available/complete in the tested monitor state:

- Foundation: no drawable/exportable geometry.
- Engineering analysis: no linked 3D solver result.
- Structural frame: selected component proxy only / no exportable geometry for the tested view.
- MEP coordination: no MEP routing model.
- Reinforcement detail: no linked rebar model.
- Digital twin: static concept only.

The test also emitted a pre-existing `TERRAVEX v111 waiting` notice because that optional v111 component was not loaded in the reduced runtime harness; the main field-package export still completed.

## Corrections made during the re-audit

1. **Level schedule truncation:** original v158.0.0 capped explicit rows after a limited number of storeys and represented the rest with an aggregate placeholder. v158.0.1 now exports each supported level up to 100 storeys.
2. **Handover readiness matching:** the original broad word `asset` could match the unrelated title `Access, adjacent assets & utilities`. v158.0.2 now matches only handover/commissioning/operations-and-maintenance/facility-management titles and falls back to the actual captured handover fields.
3. Added regression cases for 100-storey schedules and the site-context vs handover readiness mismatch.

## Not verified / remaining limitations

- The environment blocked navigation to the local test host, so a full Chromium/browser console and live UI smoke test could not be completed.
- AutoCAD desktop, Autodesk Viewer and Revit round-trip/opening were not run.
- The field sheet is a 12-discipline coordination/status register, not 12 fully detailed construction drawing sheets.
- Current building geometry remains a conceptual/parametric model; it does not automatically become a fully coordinated architectural/structural/MEP model.
- The generated relative-level schedule uses model origin only. No survey RL, coordinate reference system, vertical datum or verified benchmark is inferred.
- Structural capacity, member sizing, reinforcement design, foundation selection, geotechnical bearing parameters, MEP sizing and statutory code compliance are not inferred from missing inputs.
- BBS/BOQ data appears only when the connected source modules return data. A BBS row is not proof of capacity design.
- A successful ZIP/DXF syntax/parser test is not professional engineering approval.

## Release disposition

**Suitable for controlled deployment as an incremental Field Package information-sheet upgrade after the user applies it to the specified baseline and validates the live hosted build. Not suitable to label the resulting package IFC or Approved for Construction.**
