# QA ও Devil's-Advocate Report — TERRAVEX v122

**তারিখ:** ৪ ডিসেম্বর ২০২৬  
**Target:** v121 APEX Construction Platform + v120 Site Plotting parser  
**Result:** source-level automated checks PASS; browser UI smoke test not completed in this runner.

## 1. Automated verification

| Test group | Result | Scope |
|---|---:|---|
| JavaScript syntax | PASS | `site-plotting-animation-studio-v120.js`, `terravex-apex-construction-platform-v121.js`, `app.js`, `sw.js` |
| Core regression | PASS | v121 local data continuity, project registration/unique ID, shared project records, QS arithmetic, HSE risk score, MEP PROVISIONAL/BLOCKED states and local security boundaries |
| DXF parser | PASS | ASCII, UTF-16LE, Binary DXF, MESH quad, legacy Polyface Mesh, ACIS-specific blocker and unresolved native units |
| Hybrid intake | PASS | DXF metadata extraction, unit confirmation, source fingerprint, manual-mode bypass, engineer-correction gate, independent-validation/approval BLOCKED states and storage failure classification |
| Intake persistence | PASS | Auto project registration, source record, DXF extraction metadata, local IndexedDB persistence and mocked quota failure |
| Large-model bounds | PASS | 60,000 geometry points scanned without argument-spread overflow; correct X/Y bounds retained |
| Static integration | PASS | 10 workspace/page mounts, v122 script cache-busting, unique mounts, DXF/Hybrid integration and 128/128 required PWA shell assets |
| ZIP integrity | PASS | Archive opened and integrity-tested after packaging |

## 2. Real DXF samples from the supplied project archive

The original uploaded TERRAVEX source ZIP contained four DXF examples. All four were parsed by the v122 parser and produced a non-empty mesh geometry inventory:

| Sample | Extracted entities | Unit metadata |
|---|---:|---|
| `TERRAVEX-ANNOTATED-3D-MASSING-REVIEW-R12-FIXED-R2.dxf` | 1,320 | Not identified; native units |
| `TERRAVEX-ANNOTATED-3D-MASSING-REVIEW-R12-FIXED-R3.dxf` | 1,320 | Not identified; native units |
| `TERRAVEX-ANNOTATED-3D-MASSING-REVIEW-R12-FIXED.dxf` | 1,295 | Not identified; native units |
| `TERRAVEX-ANNOTATED-3D-MASSING-REVIEW-R12-MEASUREMENTS-ONLY-R5.dxf` | 1,238 | Not identified; native units |

These are source-archive QA fixtures, not the user's separately reported failing DXF. They confirm parser functionality against available project samples but cannot prove every third-party DXF flavour will import.

## 3. v122 fixes

- The upload zone keeps the dropped `File` objects in an independent queue even when assigning `DataTransfer.files` is unavailable in a browser.
- DXF reading uses raw bytes and the parser's encoding detection rather than assuming UTF-8 text.
- Adds UTF-16LE/BE detection, supported Binary DXF handling, MESH and Polyface Mesh face extraction.
- Adds layer/type/entity/unit/coordinate metadata to the design intake record.
- Bounding-box calculation iterates through points rather than spreading an unbounded array into `Math.min/Math.max` arguments.
- A missing active project can be created through a user prompt before intake; cancelling aborts the upload.
- IndexedDB binary write and project-metadata persistence failures are surfaced and are not counted as a successfully stored source file.
- Source versions are recorded separately; no original drawing is overwritten.
- Hybrid corrections reference the source document ID and fingerprint.
- Extraction success does not mark validation or professional approval as complete.

## 4. Engineering and processing limits

- Supported DXF intake covers tested ASCII, Binary and UTF-16 text encodings and a bounded set of geometry entities. Unsupported or malformed entities may produce a PARTIAL or BLOCKED result.
- ACIS-only `3DSOLID`, `REGION`, `BODY` and proprietary proxy geometry are not converted into mesh surfaces. Re-export a tessellated polymesh / MESH / 3DFACE view from a compatible CAD tool.
- `$INSUNITS` is used where found. If drawing-unit metadata is absent, the app preserves native coordinates and asks the engineer to confirm units. It must not interpret unresolved units as metres.
- Limits: 50 MB per intake file, 25,000 extracted DXF entities and 120,000 referenced vertices. Large models should be exported by floor, area or discipline layer.
- DWG, RVT, PDF, XLSX and ZIP may be indexed/stored but their full native geometry/workbook extraction is not implemented in this static module. IFC is only a text entity inventory here, not a geometry/federation parser.
- Automatic/Hybrid processing is source classification and supported extraction only. It does not run certified structural calculations, complete BOQ takeoff, clash detection, MEP design, code compliance or construction approval from a DXF.
- The application uses browser-local IndexedDB/localStorage; this is not server-side multi-user storage, encrypted cloud backup or cross-device sync.

## 5. Browser-test status

A Chromium UI smoke test was attempted but could not run in this managed environment: its browser policy blocks both local HTTP and `file://` pages. Therefore this release does **not** claim real Chrome/Edge drag-and-drop, IndexedDB behaviour, full page rendering, video recording or GitHub Pages deployment testing. The automated Node-based source/logic tests above passed.

## 6. Acceptance decision

**Accepted for source-level upgrade testing and GitHub staging, not accepted as a certified engineering release.** Before production use, verify the exact failing DXF in the deployed browser, confirm its `$INSUNITS`/coordinate reference, inspect unsupported entity warnings, and have a competent engineer reconcile geometry with the issued design drawings.
