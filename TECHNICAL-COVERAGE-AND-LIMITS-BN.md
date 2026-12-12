# v166 Technical Coverage & Limitations

## Implemented

### 1. Source/response reconciliation
- Combination name এবং D/L/W factors source ও solver result-এর মধ্যে exact mapping.
- Node ID ও Member ID uniqueness/completeness.
- Member i/j endpoints এবং source geometry থেকে recalculated length.
- Member diagram samples-এর monotonic station order, finite values এবং 0-to-L coverage.
- Raw solver applied loads ও reactions থেকে X/Y force এবং origin moment residual recomputation.
- Per-member demand envelope এবং governing combination পুনর্গণনা.
- Node displacement থেকে inter-storey drift পুনর্গণনা.
- Source/results mismatch হলে drawing/evidence builder BLOCKED.

### 2. CAD delivery
- Master multi-sheet DXF matrix অক্ষত রাখা হয়েছে।
- প্রতিটি A3 sheet আলাদা AC1009/R12 DXF হিসেবে export হয়।
- Individual sheet-এর coordinates 420 x 297 mm model space-এ স্থাপিত।
- `$INSUNITS=4` millimetres header.
- Sheet title block-এ preliminary engineer-review notice ও A3 model-space note.
- Sheet index CSV.

### 3. Evidence delivery
- Canonical source model SHA-256 fingerprint.
- Analysis snapshot SHA-256 fingerprint.
- প্রতিটি emitted artifact-এর path, media type, byte size ও SHA-256.
- Evidence manifest-এর SHA-256 `SHA256SUMS` তালিকায় যুক্ত।
- Source model JSON এবং analysis snapshot JSON অন্তর্ভুক্ত।
- Output Command Center-এ একই evidence + sheet-wise DXF integration.

## Verification performed
- `node --check`: ৩টি পরিবর্তিত JavaScript file — PASS.
- Automated v166 regression tests: 25/25 PASS.
- Sample 3-bay, 3-storey planar frame: 38 individual A3 sheets + 1 master DXF generated.
- `ezdxf 1.4.4`: 39/39 DXF file parse PASS.
- সব 39 DXF: AC1009/R12 এবং `$INSUNITS=4`.
- Parsed entity count: 30,986 aggregate; per-file range 45–15,493.
- HTML ID audit: 2,238 IDs, zero duplicate IDs.
- Base source-এর HTML local resource reference audit-এ 4টি পূর্ববর্তী unresolved resource পাওয়া গেছে; v166 এগুলো পরিবর্তন করেনি: `design-output-fidelity-v136.css`, `design-output-fidelity-v136.js`, `storm-to-fusion-research-chamber-v123.css`, `storm-to-fusion-research-chamber-v123.js`.

## Not verified / not provided
- Full browser interaction / GitHub Pages deployment acceptance in a live user deployment.
- AutoCAD Desktop or Autodesk round-trip and plotting acceptance.
- Paper-space Layout / Page Setup / plot style configuration.
- Native associative DIMENSION entities; dimensions are R12 line/text graphics.
- Full 3D FEM, P-Delta, modal/dynamic/seismic analysis.
- RCC/steel member capacity, reinforcement/BBS, connection design.
- Foundation/geotechnical, MEP/Fire, native BIM/IFC.

## Engineering classification
The drawings are preliminary, source-traceable analysis-response documents for the existing planar v92 solver. They are **not construction issue drawings, certified designs or professional engineering approval**. A SHA-256 match proves file identity only, not engineering correctness. Qualified professional review is required before real-world use.
