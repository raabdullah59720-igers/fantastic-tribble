# TERRAVEX DXF Detail Output & QA Upgrade v1.0.0

## লক্ষ্য

এই patch-এর উদ্দেশ্য existing Terravex DXF generators-এর তৈরি drawing-গুলোকে package issue-এর আগে কাঠামোগতভাবে পরীক্ষা করা এবং output ZIP-এ discipline-wise detail coverage report যোগ করা। এটি নতুন architectural/structural geometry বানায় না এবং কোনো source detail অনুমান করে আঁকে না।

## কোন baseline-এর জন্য

এই cumulative overlay তৈরি করা হয়েছে আপনার দেওয়া `fantastic-tribble-main (28).zip` baseline থেকে। এতে আগের Feasibility Studio workflow UI এবং EIVOS v1.0.0-এর প্রয়োজনীয় CSS/JS assets-ও রাখা হয়েছে, যাতে ওই baseline-এ একবারে upload করা যায়।

## Install

1. বর্তমান GitHub repository-এর সম্পূর্ণ backup/commit নিন।
2. এই ZIP extract করে repository root-এ রাখুন।
3. একই নামে থাকা নিচের ৩টি file replace করুন: `index.html`, `sw.js`, `engineering-output-command-center-v143.js`।
4. নিচের ৫টি JS/CSS asset নতুন file হিসেবে যোগ করুন, যদি আগে থেকে না থাকে:
   - `engineering-dxf-detail-completeness-v186.js`
   - `feasibility-studio-workflow-v1.css`
   - `feasibility-studio-workflow-v1.js`
   - `terravex-engineering-intelligence-output-v130.css`
   - `terravex-engineering-intelligence-output-v130.js`
5. GitHub-এ commit ও deploy করুন।
6. Deploy হওয়ার পর browser-এ hard refresh করুন। Service Worker নতুন `v186` shell cache namespace ব্যবহার করবে।
7. Engineering Output Command Centre থেকে package তৈরি করে ZIP-এর `13-DXF-QUALITY-ASSURANCE-v186/` folder-এ HTML, CSV ও JSON audit report আছে কি না যাচাই করুন।

## গুরুত্বপূর্ণ: repository ইতিমধ্যে newer version হলে

এই ZIP-এর `index.html` ও `sw.js` হলো `fantastic-tribble-main (28).zip` baseline-এর cumulative versions। আপনার repository যদি এর চেয়ে newer হয়, তাহলে এই দুই file সরাসরি overwrite করবেন না। নতুন helper script-এর `<script defer>` reference, output command centre-এর v186 audit integration এবং Service Worker shell asset/cache entry আপনার newer files-এ merge করুন। `engineering-output-command-center-v143.js`-এর আপনার local edits থাকলে diff করে integrate করুন।

## Generated output-এ কোথায় পাবেন

- `13-DXF-QUALITY-ASSURANCE-v186/DXF-DETAIL-COMPLETENESS-REPORT-v186.html` — readable discipline coverage এবং per-drawing report
- `13-DXF-QUALITY-ASSURANCE-v186/DXF-DETAIL-COMPLETENESS-REGISTER-v186.csv` — spreadsheet-friendly drawing/entity/layer/detail scope register
- `13-DXF-QUALITY-ASSURANCE-v186/DXF-STRUCTURAL-AUDIT-v186.json` — machine-readable audit
- `05-ENGINEERING-EVIDENCE/OUTPUT-GAP-REGISTER.csv` — existing gap register-এ DXF detail gaps-ও যুক্ত হবে
- `00-START-HERE/OUTPUT-MANIFEST.json` — `dxfDetailCompletenessV186` summary

## QA কীভাবে ব্যবহার করবেন

1. HTML report-এ প্রতিটি drawing-এর audit status, DXF version, declared unit, entities, Model Space/Paper Space entity count, layers, native dimensions, 3DFACE, TEXT/MTEXT, extents ও warnings দেখুন।
2. Discipline scope table-এ `GENERATED`, `PARTIAL_WITH_HOLD`, `HOLD`, `DOCUMENTED_ONLY`, `MISSING` বা `DXF_QA_FAIL` অবস্থাগুলো দেখুন।
3. `HOLD`, `MISSING` বা `PARTIAL_WITH_HOLD` হলে required action অনুসারে source data/solver evidence সম্পন্ন করুন।
4. Final DXF-গুলো target CAD application-এ খুলে visual review, scale, text style, dimension appearance, layer state, viewport/page setup ও plotting যাচাই করুন।

## Preservation ও rollback

- Existing geometry generators, solver files, analysis engines, BOQ/BBS engines, project data stores এবং original DOM IDs এই patch-এ পরিবর্তন করা হয়নি।
- Output orchestrator-এ কেবল DXF audit, gap reporting ও report packaging integration যোগ হয়েছে।
- rollback করতে backup/commit থেকে `index.html`, `sw.js`, `engineering-output-command-center-v143.js` restore করুন এবং নতুন `engineering-dxf-detail-completeness-v186.js` ও workflow/EIVOS assets সরান, যদি আর কোনো page/module সেগুলো ব্যবহার না করে।
- user project data বা browser storage clear করার প্রয়োজন নেই।

## সীমা

DXF audit একটি file/container ও artifact-coverage QA। Drawing filename/path-এ যে discipline scope বোঝানো হয়েছে সেটি package-এ আছে কি না, এবং drawing-এর কাঠামো, units, layer reference, entity inventory, coordinate/scalar values ও Paper Space metadata পরীক্ষা করা হয়। এটি drawing-এর প্রতিটি line/door/rebar/beam-এর engineering intent বা dimensions সত্য কি না, তা প্রমাণ করে না। Missing detail কখনো fabricate করা হয় না।

এই patch AutoCAD Desktop-এ drawing open/plot test করেনি; browser headless runtime test-ও সম্পন্ন হয়নি। ezdxf parser round-trip tests পাস করেছে, কিন্তু সেটি AutoCAD acceptance-এর বিকল্প নয়। কোনো DXF-কে অনুমোদিত construction drawing হিসেবে গণ্য করবেন না, যতক্ষণ না responsible professionals সেটি review ও approve করেন।
