# TERRAVEX — Consolidated Engineering CAD Detailing Upgrade v170.0.0

একটি cumulative GitHub patch ZIP। এই প্যাকেজে v162–v170 Engineering Analysis, Load Combination, Detailed CAD, Trusted Output, 01B→03 sync, Storm-to-Fusion runtime এবং Unified CAD Detail supplement-এর প্রয়োজনীয় source dependencies একত্র করা হয়েছে।

## কীভাবে ব্যবহার করবে

1. আগে বর্তমান GitHub Repository-এর backup/branch তৈরি করো।
2. ZIP Extract করো।
3. `PATCH/`-এর ভেতরের সব ফাইল তাদের একই relative path-এ Repository Root-এ একসঙ্গে যোগ/প্রতিস্থাপন করো।
4. `PATCH-MANIFEST-v170.json`-এ `ADD` ও `REPLACE` তালিকা মিলিয়ে নাও।
5. এক commit-এ সব file push করো; তারপর GitHub Pages redeploy ও hard refresh করো।
6. QA script চালাতে Node.js ব্যবহার করে ZIP root থেকে: `node QA/test-discipline-detailing-v170.js`

`PATCH/`-এর ২২টি file: ১৬টি নতুন (`ADD`) এবং ৬টি cumulative integration source file (`REPLACE`)। কোনো repository file delete করা হয়নি। এই ৬টি source replacement হলো পূর্ববর্তী upgrades-সহ cumulative version; তাই পুরোনো আলাদা v162–v169 patch ZIP আবার আলাদাভাবে apply করার প্রয়োজন নেই।

## Output কোথায় পাওয়া যাবে

`Engineering Output Command Center`-এর `GENERATE COMPLETE OUTPUT + DETAILING` workflow শেষ হলে নতুন additive folder তৈরি হবে:

`10-DISCIPLINE-DETAILS-v170/`

যদি ওই path-এ কোনো artifact আগে থেকেই থাকে, generator নতুনটি skip করে collision/gap record করবে; পুরোনো file replace করবে না। v169 folder, v166 structural CAD, Field Sheets, BOQ/BBS এবং অন্য আগের output file-এর path/নাম পরিবর্তন করা হয়নি।

## গুরুত্বপূর্ণ সীমা

সব Discipline-এর পূর্ণ Construction Design এই source-এ নেই। যেখানে fresh source geometry বা verified calculation নেই, সেখানে DXF-এ `HOLD / INPUT REQUIRED / NOT VERIFIED` sheet তৈরি হয়। Hold sheet কোনো design detail বা approval নয়। এই package 90%+ overall engineering accuracy, BNBC/ACI/ASCE compliance, construction approval, full 3D FEM, complete RCC/Steel design, MEP/Fire solver বা native BIM/IFC capability দাবি করে না।

সকল generated drawing-এর source revision, classification ও gap report পরীক্ষা করতে হবে; নির্মাণের আগে সংশ্লিষ্ট qualified discipline engineer-এর independent review/approval প্রয়োজন।
