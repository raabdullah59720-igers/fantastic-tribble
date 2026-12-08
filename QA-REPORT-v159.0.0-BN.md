# TERRAVEX v159.0.0 — QA Report (বাংলা)

## সারাংশ

**Code-level integration and automated package QA: PASS.**  
**Live hosted-browser test: NOT RUN.**  
**Native AutoCAD desktop open/plot round-trip: NOT RUN.**  
**Construction approval: NOT ESTABLISHED.**

এই QA কাজটি দেওয়া source baseline (`fantastic-tribble-main (25).zip`) এবং v158.1.0 field-sheet layer-এর ওপর local integration test দিয়ে করা। বাস্তব user project-এর পূর্ণ input dataset এই run-এ সরবরাহ করা হয়নি; test fixture/mock source-module values ব্যবহার করেছে।

## Test evidence

| পরীক্ষা | ফলাফল |
|---|---|
| JavaScript syntax checks (`field-execution-detail-engine-v159.js`, `field-design-input-bridge-v149.js`, `engineering-output-command-center-v143.js`, `sw.js`) | PASS |
| v159 engine unit/guard tests | PASS — 21 artifacts, 7 DXF; stale/demo/invalid data guarded |
| Actual bridge `buildPackageArtifacts()` integration harness | PASS — 40 artifacts, 20 DXF, no duplicate paths |
| Independent `ezdxf` parse of integration DXFs | PASS — 20/20 parsed, 0 audit errors, 0 fixes |
| HTML static ID baseline comparison | PASS — 2,095 IDs; identical ordered sequence; no duplicate IDs |
| Required service-worker shell assets | PASS — 163/163 paths exist |
| Live output centre regression harness | PASS — 16/16 checks (release marker/cache assertions adapted in local harness for v159) |
| AI copilot regression | PASS — 10/10 |
| v94 orchestrator mock harness | PASS |
| ZIP test (`unzip -t`) | PASS |

## প্রধান integration পরিবর্তন

- Existing `Complete Field Package` action-এ v159 artifact build যুক্ত হয়েছে। নতুন UI panel বা নতুন renderer তৈরি করা হয়নি।
- v158.1.0 full detail sheet engine dependency/version preflight আছে।
- Service worker cache version v159 এবং নতুন JS asset required shell-এ যুক্ত।
- Specialist module DXF independently validate হয়; malformed/unsupported specialist drawing হলে সেটি বাদ দিয়ে gap record করা হয়, অন্যান্য valid artifact package-এ থাকতে পারে।
- Structural reference export-এ current report/model fingerprint, successful report, finite node coordinates এবং non-demo guard আছে।
- Reinforcement export-এ current model signature ও active selected design linkage বাধ্যতামূলক।
- Site set-out output valid current canonical site+footprint geometry থাকলেই তৈরি হয়; no-plot/invalid polygon হলে fabricated set-out হয় না।
- V111 model output যদি declared storey count-এর কম হয়, plan status partial এবং reason gap report-এ লেখা হয়।

## কী কী বাস্তব source output সংযুক্ত হয়েছে

1. Local XY site/building set-out reference.
2. V111 all-floor 2D coordination plan.
3. V111 exploded and assembled 3D coordination DXFs.
4. Room-by-floor schedule, floor geometry audit এবং room geometry bundle.
5. Current linked reinforcement 2D member detail এবং 3D centreline wireframe (শুধু source return করলে).
6. Current user-defined 2D structural frame reference ও node/member schedule (শুধু valid current analysis output থাকলে).
7. Current revision-linked live opening geometry schedule/metadata.
8. ITP/hold-point, construction sequence/dependency এবং daily field engineer record templates.
9. Drawing index, completeness register, missing/blocker JSON এবং HTML report.

## QA-তে ইচ্ছাকৃতভাবে সীমাবদ্ধ রাখা হয়েছে

- V111 floor geometry source module সর্বোচ্চ 60 storey পর্যন্ত দিতে পারে; Section 01 100 storey চাইলে অবশিষ্ট floor-এর geometry তৈরি হয়েছে বলে দাবি করা হয় না।
- Local XY coordinates surveyor-verified CRS, benchmark, legal boundary বা total-station control নয়।
- V111 room partitions schematic coordination; wall thickness, opening sizes, lintel, sill, waterproofing ইত্যাদির approved construction detail নয়।
- Reinforcement CAD কেবল current linked member detail; whole-building BBS/rebar detailing নয়। 3D হলো centreline wireframe, solid bent-bar fabrication model নয়।
- Structural reference হলো user-supplied 2D frame analysis model; full 3D building FEM, complete load combinations, code-compliant design certificate নয়।
- MEP, fire, geotechnical, pile/foundation, temporary works, lifting/scaffold, concrete mix/curing and method-statement details real discipline module geometry/input/approval না থাকলে pending/register/template থাকে।
- Native DWG, RVT, IFC, Revit family, editable BIM authoring database বা signed construction issue তৈরি হয় না।

## Final acceptance status

Code integration ও generated ASCII DXF parsing test pass করেছে। কিন্তু CAD parser test কেবল file structure যাচাই করে; drawing-এর engineering correctness, units as interpreted by AutoCAD, plot style, font rendering, layer readability, dimension scale, topology, clash-free coordination, construction suitability বা code compliance প্রমাণ করে না।

Deploy করার পর actual project দিয়ে package generate করে AutoCAD desktop-এ representative DXF খুলে units/scale/text/lineweight/layer/plot test করতে হবে। তারপর discipline engineer-এর signed review ছাড়া field construction-এ ব্যবহার করা যাবে না।
