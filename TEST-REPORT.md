# TERRAVEX v187.1.0 — Verification Report

Test date: 2026-12-14
Target source: user-uploaded `fantastic-tribble-main (29).zip`
Release type: additive repository-root overlay (1 new runtime JS + 2 targeted replacements)

## 1. Node integration and package tests

Result: **33/33 PASS**.

- 2D fixture export: 41 DXF files.
- 3D fixture export: 3 DXF files.
- Complete fixture export: 44 DXF files.
- ZIP CRC/integrity checks: 3/3 PASS.
- DXF audit reported zero failed drawings for the populated fixture.
- Corrupt DXF, mismatched DXF audit count, stale v172/v185 revisions, incompatible source API versions, duplicate paths, path traversal, absolute paths, Windows drive paths and unsafe filename characters were rejected.
- Missing geometry and missing discipline inputs remain explicit HOLD; no geometry or reinforcement data is fabricated.
- Target repository preflight accepted the uploaded baseline and correctly rejected a deliberately modified/unknown `index.html` hash with `MERGE REQUIRED`.
- Legacy Design Intelligence controls were confirmed in source.

Command:

```bash
node QA/test-design-intelligence-field-cad-v1871.cjs /path/to/unpatched/fantastic-tribble-main
```

## 2. Chromium 144 — isolated browser download smoke

Result: **UI mount PASS, 3/3 real browser downloads PASS, 3/3 downloaded ZIP integrity PASS, zero page errors, zero console errors**.

| Mode | Downloaded archive | Entries | DXF | ZIP integrity |
|---|---:|---:|---:|---|
| 2D | 704,886 bytes | 84 | 41 | PASS |
| 3D | 135,194 bytes | 46 | 3 | PASS |
| Complete | 770,423 bytes | 87 | 44 | PASS |

This smoke uses the actual source geometry/detail/CAD audit/ZIP libraries and a controlled QA project provider fixture. It verifies Chromium's real download event, not merely a mocked click. It is not a test of the user's live GitHub Pages origin or the user's private project data.

Command:

```bash
TERRAVEX_SOURCE_ROOT=/path/to/unpatched/fantastic-tribble-main python QA/browser-download-smoke-v1871.py
```

## 3. Full application smoke and baseline comparison

Chromium 144 loaded the original app source with v187.1.0 added. All 99 local script tags in the patched harness executed without script-load failures. The field-CAD API, v172, v185, v186, v113, Studio and automation APIs were present. All three new buttons mounted. Existing 2D, 3D, Report and JSON controls remained present.

One missing legacy local script reference (`design-output-fidelity-v136.js`) and two runtime page errors (`geotechnical-intelligence-core-v109.js`: `doc.getElementById is not a function`; `advanced-workbench.js`: `URL: Invalid URL` from PWA setup under `about:blank`) were also present with the original unpatched baseline, with identical messages/stacks. The v187.1 patch did not add these issues. Console errors and failed requests were zero in this harness.

The full-app smoke is a static/isolated harness, not a full live-origin service-worker/PWA test.

## 4. GitHub root-overlay preflight

Result: **PASS**. Both package self-check and target-repository hash preflight passed (including rejection of an unknown modified source hash).

- Exactly 3 runtime files: add 1, replace 2, delete 0.
- Runtime files are at ZIP root, beside `index.html`; no `PATCH/` nesting.
- Each runtime file is under 1 MB; conservative 25 MB per-file guard passed.
- SHA-256 and byte-count checks passed.
- `index.html` contains exactly one v187.1 exporter script reference.
- `sw.js` cache version and REQUIRED_SHELL entry match the manifest.

Command:

```bash
node QA/verify-root-overlay.cjs
node QA/preflight-live-repo.cjs /path/to/cloned/repository
```

## 5. Not verified / engineering boundary

- No remote GitHub repository commit or Pages deployment was performed.
- The user's actual live Pages URL, real account permissions and branch protection were not tested.
- Target CAD application opening/plotting was not tested; a structurally valid DXF is not automatically a correct plotted drawing in every CAD package.
- DXF structural audit is not engineering certification, code compliance approval, survey verification or `Approved for Construction` authorization.
- 3D output is source-derived architectural wall mesh and coordination wireframe, not full semantic BIM or closed-solid model.
- Missing structural, reinforcement, MEP, fire, geotechnical or survey inputs remain marked HOLD / incomplete; users must not treat absent data as completed engineering design.

## Release statement

v187.1.0 passed its reproducible automated tests, isolated Chromium download smoke and local upload preflight. It is prepared as a GitHub repository-root overlay, but must be extracted and reviewed before files are added to the repository. A ZIP uploaded as one file will not activate the app update.
