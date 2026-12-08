# TERRAVEX v159.1.0 — Stability Upgrade QA Report

## QA সিদ্ধান্ত

**Automated regression ও generated-package validation: PASS.**

**Hosted production browser এবং native AutoCAD desktop verification: NOT VERIFIED.**

এটি source-level + isolated full-app runtime QA; production deployment বা AutoCAD desktop acceptance test-এর বিকল্প নয়।

## Source baseline ও scope

- Source baseline: `fantastic-tribble-main (25).zip`
- Upgrade target: v159.0.0
- Release: v159.1.0
- Replaced app files: ৫টি
- Added/deleted app files: ০/০
- Existing static DOM IDs: 2,095; exact ordered comparison: PASS
- Service-worker shell entries: 163; missing files in overlaid full app: 0

## কী stability fix হয়েছে

1. **Concurrent generation/cancel race:** worker ownership token যোগ হয়েছে। পুরোনো run-এর `finally` block নতুন run-এর worker terminate বা UI busy state overwrite করতে পারবে না। Cancel/restart ownership এবং stale-run UI write protection পরীক্ষা করা হয়েছে।
2. **ZIP input validation:** empty artifact, duplicate archive path, absolute/traversal path, invalid canonical path, per-file/total size limit ও excessive entry count যাচাই হয়।
3. **DXF strict checks:** AC1009/R12 structure, numeric group code/value, finite numeric data, EOF/entity structure ও explicit `$INSUNITS` code যাচাই হয়।
4. **Trusted unit normalization:** source metadata বা trusted `-R12-METRES` / `-R12-MM` filename convention থেকে unit অনুপস্থিত থাকলে সংশোধন করা যায়; explicit contradictory unit বা unknown unit হলে file reject/record হয়।
5. **Project revision integrity:** stale floor/rebar/structural output বর্তমান project snapshot-এর সঙ্গে না মিললে export block/omit হয়।
6. **Geometry validation:** footprint coordinate bounds, duplicate/zero edge, self-intersection ও site-boundary containment পরীক্ষা হয়; invalid/out-of-site footprint থেকে set-out তৈরি হয় না।
7. **Optional artifact isolation:** cyclic/oversized optional evidence পুরো package fail না করিয়ে gap record তৈরি করে।
8. **Specialist drawing isolation:** malformed optional specialist DXF বাদ যায়; critical master/field DXF invalid হলে package fail-closed থাকে।
9. **Floor/source limitation disclosure:** engine source limit (৬০ floor) এবং absent source model output-কে generated বলে দেখায় না।

## Automated test results

### 1) Field Execution Detail Engine

- Result: PASS
- Artifact count: 21
- DXF count: 7
- Drawing count: 6
- Gap count: 0 for isolated valid fixture
- Tested: explicit units, rebar unit normalization, polygon topology/containment, cyclic evidence, oversized optional evidence isolation, stale floor revision blocking, guarded demo exclusion, stale rebar exclusion, invalid structural coordinates, stale structural report, malformed specialist drawing isolation, 60-floor limit disclosure, no-plot set-out blocking.

### 2) Bridge Integration

- Result: PASS
- Integration artifact count: 40
- DXF count: 20
- Unique artifact paths: PASS
- Duplicate paths: none
- ZIP input validation: PASS
- ZIP input bytes in test fixture: 182,223
- All DXF headers/numeric values/explicit units valid: PASS
- Source module CAD and revision-linked window schedule inclusion: PASS

### 3) Output Lifecycle / ZIP Stability

- Result: PASS
- Duplicate path rejection: PASS
- Path traversal rejection: PASS
- Empty artifact rejection: PASS
- Worker ownership regression checks: PASS
- Stale-run UI write protection: PASS

### 4) Existing Workspace Regression

- Result: PASS
- Existing HTML ID count: 2,095
- ID values and order: exact match to baseline
- Service-worker required shell: 163 entries
- Missing required shell files: 0
- Cache release: `terravex-apex-shell-v159-1-0-field-execution-detail-stability-pack`

### 5) Full Field Package Runtime

- Result: package generation PASS with gaps recorded
- Test model: 10 floors; dimensions 52 m × 29 m; floor height 3.6 m; coverage 35%
- Generated ZIP: 54 entries
- Reported package file count: 54
- Progress: 100%
- ZIP integrity: PASS
- DXF files: 20
- Independent `ezdxf` 1.4.4 parse: 20/20 pass
- Unit headers: 15 drawings report millimetres (`$INSUNITS=4`), 5 report metres (`$INSUNITS=6`)
- Parser errors: 0
- Recorded gaps: 45

এই 45টি gap test fixture-এ missing project inputs বা unavailable source-module results-এর কারণে ছিল। এগুলোকে engineering design তৈরি হয়েছে বলে গণ্য করা হয়নি। Runtime log-এ V111 “v110 or Section 01 engine unavailable” wait message-ও পাওয়া গেছে; তাই ঐ specific harness run-এ কিছু source-linked floor output অনুপস্থিত ছিল এবং gap register-এ তা দৃশ্যমান রাখা হয়েছে।

## Browser ও Autodesk test সীমা

- Headless Chrome smoke attempt blocked by execution-environment browser policy (both loopback and file URL navigation blocked). তাই live browser rendering/runtime console verification pass দাবি করা হচ্ছে না।
- Native AutoCAD/Autodesk desktop-এ open, visual text legibility, plotting, xref, font substitution ও sheet setup যাচাই করা হয়নি। Independent DXF parser validation শুধুমাত্র file structure ও unit metadata যাচাই করে; এটি Autodesk visual acceptance test নয়।
- Production hosting/CDN/service-worker deployment-এর পরে deployed site-এ smoke test করা বাকি।

## Engineering use restriction

এই patch export pipeline ও drawing package robustness বাড়ায়; অনুপস্থিত soil report, structural load/calculation, reinforcement design, MEP routing, fire system, tolerances বা code approvals তৈরি করে না। Generated schedules/templates/reference drawings engineer-verified ও approved না হওয়া পর্যন্ত construction issue নয়। IFC/Approved-for-Construction status শুধুমাত্র দায়িত্বপ্রাপ্ত qualified engineer-এর formal approval-এর পর প্রযোজ্য।
