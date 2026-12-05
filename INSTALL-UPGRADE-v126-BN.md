# TERRAVEX APEX v126 — Project-Specific Engineering Evidence Engine

## Upgrade type

এই package একটি **patch-only upgrade**। এটি নতুন sidebar panel তৈরি করে না। v125 Universal Engineering Core-এর ঠিক নিচে Engineering Studio-তে Project-Specific Engineering Evidence Engine যুক্ত হয়। Existing solver বা engineering panel replace করা হয় না।

## Compatibility baseline

এই patchটি ধারাবাহিক v125 application-এর ওপর বসাতে হবে:

`fantastic-tribble-main (17).zip` → v119 → v120 → v121 → v122 → v123 → v124 → v125 → **v126**

v125 এবং আগের patch stack ইনস্টল না থাকলে v126 একা ব্যবহার করে compatibility নিশ্চিত হবে না।

## Files

### Replace
- `index.html`
- `sw.js`

### Add
- `terravex-project-engineering-evidence-v126.js`
- `terravex-project-engineering-evidence-v126.css`
- `engineering-evidence-schema-v126.json`

`QA/` folder-এর files test/documentation; runtime-এর জন্য আবশ্যক নয়।

## Installation

1. GitHub repository-র current `index.html` ও `sw.js` backup করো অথবা আলাদা branch তৈরি করো।
2. ZIP extract করে root-level files repository root-এ copy করো।
3. `index.html` ও `sw.js` replace করো; তিনটি new runtime asset add করো।
4. `QA/` folder রাখতে চাইলে একই relative path-এ রাখো।
5. GitHub Pages deploy হওয়ার পর app reload করো; Service Worker cache update-এর জন্য একবার hard refresh এবং প্রয়োজনে দ্বিতীয় reload করো।
6. Engineering Studio খুলে v125 core-এর পর `PROJECT-SPECIFIC ENGINEERING EVIDENCE ENGINE v126` card দেখো। এটি নতুন navigation panel নয়।
7. Project Management থেকে Project ID active করো; না হলে form-এ সঠিক Project ID manual entry করো।
8. Evidence category নির্বাচন করে `LOAD CATEGORY TEMPLATE` ব্যবহার করো। Structured JSON-এ required metadata পূরণ করো, common fields-এ source, date, revision, location, provenance ও document reference দাও।
9. `REGISTER EVIDENCE RECORD` চাপো। `PROVISIONAL` বা `PENDING_ENGINEER_REVIEW` ফলকে VERIFIED হিসেবে ব্যবহার কোরো না।
10. Discipline নির্বাচন করে `CHECK EVIDENCE READINESS` এবং `SCAN DATA CONFLICTS` চালাও। JSON report export করে project document control-এ সংরক্ষণ করো।

## Supported evidence categories

1. Site Survey & Topography
2. Geotechnical & Geological Investigation
3. Building Design Criteria
4. Structural Load Register
5. Material Batch & Test Certificates
6. Climate & Natural Hazard Records
7. Adjacent Building & Structure Survey
8. Underground & Above-ground Utility Records
9. Construction Method & Temporary Works
10. Quality Test & Inspection Evidence

প্রতিটি category-তে required structured keys-এর JSON template রয়েছে। Category requirements evidence intake-এর completeness rules; এগুলো কোনো code-compliance checklist বা সব প্রকল্পের জন্য পূর্ণ design-basis specification নয়।

## Data and behavior

- Records v125-এর common evidence store/API ব্যবহার করে, যাতে project context ও audit trail একই framework-এ থাকে।
- Evidence input পরিবর্তিত হলে v125 dependency service সংশ্লিষ্ট design outputs stale হিসেবে চিহ্নিত করতে পারে।
- একই category/reference/revision duplicate registration সাধারণত reject হয়।
- একই comparison identity ও parameter-এ materially different numeric observations থাকলে `CONFLICT_REQUIRES_ENGINEER_REVIEW` তৈরি হয়। কোনো value নিজে থেকে বেছে নেওয়া হয় না।
- `ASSUMED` এবং `SIMULATED` records কখনো physical measured/certified evidence হিসেবে গণ্য হয় না।
- `USER_ENTERED` record review না হওয়া পর্যন্ত unverified থাকে।
- `PENDING_ENGINEER_REVIEW` মানে metadata-complete reference; এটি verified evidence, solver validation বা construction approval নয়।

## Important limitations

- এই module evidence metadata ও user-entered structured fields রেকর্ড করে; মূল PDF/DWG/XLSX/scan content parse বা authenticate করে না। Original files Design Intake / Document Control workflow-এ রাখতে হবে এবং এখানে reference দিতে হবে।
- Laboratory accreditation, issuer identity, surveyor credentials বা engineer license authenticate করা হয় না।
- Category readiness কেবল configured metadata completeness ও conflicting records পরীক্ষা করে; structural/RCC/steel/geotechnical/MEP solver চালায় বা validate করে না।
- `MEASURED`, `CERTIFIED`, `OFFICIAL` provenance নির্বাচন user-supplied declaration; automatic proof নয়। SHA-256 field optional এবং user-supplied; application original file থেকে hash গণনা করে না।
- Browser storage v125-এর IndexedDB/localStorage ব্যবস্থা অনুসরণ করে; এটি server database, encrypted cloud storage, secure multi-user ACL বা multi-device sync নয়।
- Data conflicts require engineering reconciliation; automatic averaging, selection বা correction করা হয় না।
- Construction release-এর জন্য applicable code, project-specific tests, independent checks, authorized engineer review এবং statutory approvals আলাদা করে প্রয়োজন।

## Backward compatibility

`app.js`, TABGES, Structural v92, RCC v98, Steel v97, Geotechnical v99/v109, v112 verification core, CAD geometry, APEX construction workspace v121, Fusion Chamber v123, Site Plotting v120 এবং v125 core source এই patch-এ replace করা হয়নি।
