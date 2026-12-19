# TERRAVEX v189 · Deep Regression QA Report

## Result

**PASS: source integration, CAD fixtures, legacy compatibility and end-to-end field-package tests executed.** The package gate was updated after a failed end-to-end test exposed that the legacy v159 validator accepted AC1009/R12 only and silently excluded the new AC1015/R2000 drawings. The corrected gate accepts both formats and preserves unit-conflict rejection.

| Check | Result |
|---|---:|
| Input disciplines | 7 |
| Generated v189 DXF sheets | 7 |
| Generated CSV input registers | 7 |
| v189 fixture artifacts | 16 |
| DXF format | AC1015 / AutoCAD R2000 |
| DXF units | Millimetres (`$INSUNITS = 4`) |
| Native dimensions in v189 fixture output | 20 |
| v189 DXF fixture audit hard failures | 0 |
| Legacy AC1009/R12 validator compatibility | PASS |
| Modern AC1015/R2000 validator compatibility | PASS |
| Unit metadata insertion / mismatch rejection | PASS |
| Complete Field Package includes all 7 v189 DXFs | PASS |
| Packaged DXF archive audit errors | 0 (all 7 drawings) |
| Packaged DXF read/write/reopen test | PASS (all 7 new drawings) |
| All DXFs in Complete Field Package | PASS (52 files: 21 AC1009 + 31 AC1015; 6,755 model-space entities; zero audit errors) |
| ZIP CRC and duplicate-path check | PASS |
| Output fingerprint and saved-input package integration | PASS |
| Old static panel IDs preserved | PASS (2265 of 2265; only one new mount ID) |
| Service-worker shell references | PASS (204 assets checked in baseline audit) |
| JavaScript syntax checks | PASS |

## Executed checks

- `node --check` on v189 Studio, v188 construction-detail renderer, output command center, field-execution detail engine, service worker and test scripts.
- `node test-structural-cad-studio-v189.cjs`.
- `node test-structural-cad-studio-v189-integration.cjs`.
- `node test-structural-construction-details-v188.cjs`.
- `node test-dxf-r12-r2000-compatibility-v1591.cjs`.
- Legacy feature regression checks: v183 unified design-development (53 assertions), v184 intelligent room layout, v185 construction-detail coordination and Engineering Depth System (32 assertions).
- Independent `ezdxf` audit/read-write/reopen of all seven new v189 DXFs extracted from a real Complete Field Package ZIP. Each returned AC1015, mm units, non-empty modelspace and zero audit errors.
- Independent `ezdxf` audit of every DXF in that generated Complete Field Package: 52 drawings (21 AC1009 and 31 AC1015), 6,755 model-space entities, zero audit errors. Legacy R12 text uses its declared CP1252 codepage; modern R2000 drawings are preserved as expected.
- Complete Field Package runtime fixture: 117 archive entries; all seven v189 DXF sheets, seven registers, JSON report and README retained; archive CRC valid and paths unique.
- Static preservation and service-worker inventory comparison against the supplied baseline.

## Known verification limits

- A live interactive Chromium browser test could not be completed because the container's browser navigation was blocked by its administrator policy. Browser visual verification is not claimed.
- AutoCAD / BricsCAD desktop open-save round-trip was not available in this environment.
- Some older repository test files contain pinned release-version/cache assertions (for example, expecting historical v185 cache names or v160.0.0 while the supplied baseline uses a newer engine). Such assertions are stale against this baseline and are not represented as current product failures or passes.
- This CAD renderer does not perform structural analysis/design calculations or code-compliance checks.

## Engineering and data boundaries

- Geometry is generated only from saved explicit input; missing information remains HOLD rather than invented design.
- Saved input is local to the current browser/device (`localStorage`), not synchronized across devices/users.
- A live monitor is a preview, not proof of structural adequacy.
- All drawings require independent review and approval by a qualified structural engineer before construction use.
