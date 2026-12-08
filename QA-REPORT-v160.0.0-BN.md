# TERRAVEX v160.0.0 — Deep QA Report

## Release verdict

**Automated integration QA: PASS, with scope limitations.**

এই release existing live 3D monitor ও Master DXF export-এর মধ্যে shared-revision coordination overlay sync করেছে। এটি ১৫টি discipline-এর পূর্ণ automatic calculation/detail generator নয়।

## Source preservation

- Baseline: `fantastic-tribble-main (25).zip`
- Existing HTML static IDs: 2,095
- ID order / sequence unchanged: PASS
- Existing Engineering page count: 1
- Existing `engThreeModelStage` count: 1
- Service worker required shell assets: 164
- Missing shell assets: 0
- v160 sync module precached: yes
- v158.1 field-sheet dependency present/pre-cached: yes

## New live sync unit tests

PASS:
- canonical model revision and live monitor revision match check
- current canonical grid line generation
- live overlay setter bridge preserves v149 field marker metadata
- valid structural source provider acceptance
- discipline status reflects source-provider category counts
- geotechnical source-provider category and dedicated DXF layer
- stale provider revision rejected
- provider units other than metres rejected
- malformed/zero-length provider geometry rejected atomically
- stale live monitor revision blocks drawing export
- no-plot visual proxy does not issue field geometry

The synthetic provider tests verify the adapter contract; they do not prove that missing structural/geotechnical modules already supply real geometry in the production app.

## Full application simulated runtime

- Full Field Package generated: 56 entries
- Test building: 10 storeys, 52 m × 29 m, 3.6 m floor height
- Canonical revision: `TVX157-db2af803`
- Live monitor revision: same revision
- Current source-generated overlay: 44 canonical model grid reference segments
- Monitor-applied overlay segments: 44
- Master DXF merged grid-reference lines: 44
- Sync/status text annotations: 11
- Standalone overlay DXF: 44 LINE + 11 TEXT entities
- Master DXF: 476 LINE + 98 TEXT entities in audited export
- Current test did not provide live room/partition geometry; architecture overlay was correctly marked `SOURCE GEOMETRY UNAVAILABLE`.
- Current source runtime did not register structural, reinforcement, foundation, MEP, fire, geotechnical or survey-world geometry providers; those remain missing/provider-required statuses.
- Existing field package gap register: 45 gaps; not suppressed.

Important classification: the 44 lines are **model grid coordination references** at available floor elevations. They are not structural column grid verification, survey benchmarks, CRS-controlled site setting-out or approved construction geometry.

## DXF / ZIP checks

- ZIP entry count: 56
- ZIP CRC check: PASS
- DXF files independently audited: 21
- DXF parser errors: 0
- DXF parser repairs: 0
- DXF drawing units explicit: yes (metres / millimetres as applicable)
- Master DXF unit: metres (`$INSUNITS=6`)
- Standalone live overlay unit: metres (`$INSUNITS=6`)
- Master overlay extents updated after merge: yes
- DXF merge restricted to LINE/TEXT overlay contract: yes

## Existing subsystem regression results

- Field design input bridge: 15 test fields captured; one spatial marker accepted and one outside-plot marker blocked; 33 artifacts generated in fixture.
- Construction field sheets: 12 sections; 11-level baseline fixture; 100-storey stress fixture generated 101 level rows and 360 m top elevation.
- Detail expansion: 27 pages; 18 source fields; 80 BBS rows; 70 BOQ rows; 101 levels.
- Field execution bridge: 40 artifacts, 20 DXFs, unique paths and valid numeric DXF output.
- Output manager: path validation, duplicate/traversal rejection, Master DXF merge, extents update, sync JSON and overlay DXF tests passed.

## Not verified in this environment

- Hosted production browser live interaction / console smoke test: NOT RUN. The sandbox browser policy blocked local-loopback browser navigation; this is not claimed as a pass.
- Desktop AutoCAD open/plot/print preview: NOT RUN. DXF was parsed independently but not opened in licensed AutoCAD desktop here.
- Revit actual CAD link/import test: NOT RUN.
- Native editable RVT / IFC output: NOT implemented in this release.
- The 15-discipline fully automatic design goal: NOT achieved by this patch; several discipline source engines/providers are absent or not yet globally positioned in the project model.

## Acceptance note

v160.0.0 is an integration foundation and synchronized coordination overlay. Before construction use, generate a project-specific package, resolve all required inputs, check revision parity, and obtain discipline engineer approval and survey verification.
