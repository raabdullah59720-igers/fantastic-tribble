# TERRAVEX v195 · QA & Root-Cause Report

## Root cause confirmed

Screenshot-এ দেখানো alert ছিল:

`Structural or architectural CAD Studio module is not loaded.`

Source inspection ও runtime introspection-এ দেখা গেছে, দুই studio script load হওয়ার পর state APIs পাওয়া যাচ্ছিল, কিন্তু `buildArtifacts()` public API-তে ছিল না। Orchestrator-এর integrated pack guard এই function-দুটো পরীক্ষা করে; তাই loaded module-কে ভুলভাবে unavailable হিসেবে গণ্য করছিল। এটি download permission বা DXF geometry issue নয়, module export-contract defect।

## Patch content

- `index.html`: versioned query strings এবং deferred script order ঠিক করা।
- `engineering-structural-cad-studio-v189.js`: public `buildArtifacts()` API expose করা।
- `engineering-architectural-cad-studio-v190.js`: public `buildArtifacts()` API expose করা।
- `engineering-automation-orchestrator.js`: runtime diagnostics, ZIP validation, visible status, repeat-download fallback এবং 180-second Blob URL retention। General download URL retention-ও 60 seconds করা হয়েছে।
- `sw.js`: shell cache generation v213-এ bump করা।

## Test results

| Check | Result |
|---|---:|
| Structural public API builder exposure | PASS |
| Architectural public API builder exposure | PASS |
| Runtime module + ZIP writer inspection | PASS |
| Structural fixture artifacts | 16 total, 7 DXF |
| Architectural fixture artifacts | 28 total, 13 DXF |
| Full integrated builder | PASS, 48 files |
| Integrated package archive size | 203,204 bytes |
| Integrated archive ZIP integrity (`unzip -t`) | PASS |
| DXFs in integrated archive | 22 |
| DXF save/reopen and independent audit | 22/22 PASS |
| DXF audit errors / fixes | 0 / 0 |
| Entity count across audited DXFs | 255 |
| Discipline DXF format | 20 AC1015 / R2000, mm |
| Base QA fixture drawings | 2 AC1009 / R12 (metre-based fixture) |
| Download fallback behavior | PASS: anchor click, repeat link, filename, 180,000 ms retention |
| Application JavaScript syntax | 129/129 files PASS |
| Modified script syntax | 5/5 relevant scripts PASS |
| Existing HTML IDs | 2,266 retained; no added or removed IDs |

The seeded integration test used real Structural/Architectural module builders and the actual integrated-pack orchestrator, with a controlled Section 01 model fixture. It generated and validated a 48-entry archive. The two base design DXFs in this fixture are legacy R12/metre drawings; the 20 discipline DXFs are R2000/mm.

## Not verified in this environment

- Chromium visual/browser navigation was blocked by the runtime environment (`ERR_BLOCKED_BY_ADMINISTRATOR`); visual UI verification could not be completed.
- AutoCAD desktop opening/printing was not run.
- GitHub Pages deployment on the user's live repository was not run.

## Engineering limitation

A valid ZIP and clean DXF audit establish file/container structure, not engineering adequacy. Missing or stale discipline data remains HOLD and requires qualified engineering review. Output must not be treated as approved construction documentation.
