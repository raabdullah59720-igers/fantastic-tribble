# TERRAVEX APEX — v159.0.0 Field Execution Detail Upgrade

**Release type:** Incremental developer patch  
**Required installed release:** v158.1.0  
**Scope:** Source-linked Field Execution CAD, schedules, evidence and completeness reporting

## উদ্দেশ্য

এই upgrade-এর লক্ষ্য Field Engineer-এর জন্য existing Complete Field Package-এ বাস্তব source module থেকে পাওয়া detailing, member/geometry reference, schedule, inspection/sequence templates এবং missing-detail report একত্র করা। Existing UI panel/architecture না বদলে current output action-এ integration করা হয়েছে।

## নতুন/সংযুক্ত output

- Local XY site/building set-out reference DXF — কেবল canonical site + footprint geometry valid হলে; survey datum/CRS/benchmark নয়।
- V111 source engine থেকে all-floor 2D coordination DXF, exploded 3D coordination DXF এবং assembled 3D coordination DXF।
- Floor-by-floor room programme CSV, floor geometry audit JSON এবং room geometry bundle JSON।
- Current selected design ও current model signature মিলে গেলে linked member reinforcement 2D DXF এবং 3D centreline-wireframe DXF; stale/unlinked হলে include নয়।
- Successful current non-demo structural report ও finite node/member data থাকলে user-defined 2D structural frame reference DXF এবং node/member schedule।
- Live 3D monitor geometry current Section 01 revision-এর সঙ্গে মিলে গেলে window geometry schedule এবং door/stair/grid reference metadata।
- ITP/hold-point starter template, construction sequence/dependency template, daily field engineer record template।
- Drawing register, JSON index, HTML completeness report এবং blocked/missing detail report।
- পূর্ববর্তী v158.1.0 multi-discipline full detail sheets ও full schedules অক্ষত থাকে।

## ব্যবহার

Generated ZIP-এ `06-FIELD-EXECUTION/` হলো source-module execution detail; `02-FIELD-SHEETS/` হলো v158.1.0 multi-discipline sheets। প্রতিটি file-এর `source`/`validation` metadata এবং completeness report দেখে ব্যবহার করতে হবে।

## Honest engineering boundary

এই patch অনুপস্থিত design তৈরি করে না। Existing source engine floor coordination সর্বোচ্চ 60 storey পর্যন্ত ফেরত দিলে 60-এর বেশি model storey partial হিসেবে রিপোর্ট হবে। V111 room geometry area-based schematic; এটি approved wall/door/window construction drawing নয়। Reinforcement output সীমিত একটি current linked member; complete building reinforcement নয়। Structural output user-supplied 2D frame reference, full 3D FEM/code design নয়। MEP/fire/geotechnical/foundation details real module design geometry ছাড়া register/gap হিসেবে থাকবে।

DXF R12 ASCII deliverable; native DWG/RVT/IFC/BIM নয়। AutoCAD desktop এবং hosted site-এর live browser round-trip এই QA run-এ করা হয়নি। কোনো output-ই automatically IFC/approved-for-construction নয়।

## Package layout

- `PATCH/` — upload করার ৫টি application file
- `QA/` — local automated test scripts; repository deployment-এর জন্য upload করতে হবে না
- `INSTALL-UPGRADE-v159.0.0-BN.md` — বাংলা install/rollback guide
- `QA-REPORT-v159.0.0-BN.md` — test scope and result
- `DEVILS-ADVOCATE-v159.0.0-BN.md` — residual risk review
- `PATCH-MANIFEST-v159.0.0.json` — files and hashes
- `SHA256SUMS-v159.0.0.txt` — SHA-256 checksums
