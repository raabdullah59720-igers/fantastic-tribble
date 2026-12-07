# TERRAVEX v151 — QA Report

## Scope

Screenshot-এ দেখা `BUILDING INPUT LAYERS · v149` overlay panel-টিকে minimize/restore করা। Patch v150 source tree থেকে তৈরি; বিদ্যমান monitor input/evidence/output data pipeline অপরিবর্তিত রাখার জন্য সীমিত চারটি replacement file দেওয়া হয়েছে।

## Implemented

- প্রথমবার panel compact/minimized অবস্থায় শুরু হয়।
- Compact state-এ 76px minimum-width `INPUTS +` button থাকে; building viewport-এর বড় অংশ আর ঢাকা পড়ে না।
- Expand করলে আগের quick input rows, all-input details এবং field readiness panel-এ থাকে।
- `MIN −` দিয়ে পুনরায় compact করা যায়।
- Toggle-এ accessible `aria-label`, `aria-expanded`, title এবং keyboard-focus styling আছে।
- User preference refresh, repeated panel render এবং reload-এর পরও local storage-এ সংরক্ষিত হয়। Storage unavailable হলে in-page toggle fallback হিসেবে কাজ করে।

## Verification

- Runtime-style fake-DOM toggle/persistence regression: **8/8 PASS**.
- JavaScript syntax check for bridge script: **PASS**.
- Service-worker JavaScript syntax check: **PASS**.
- HTML parser check: **PASS**.
- Release marker, cache-busting URLs, storage key and collapsed CSS assertions: **PASS**.
- Service worker required shell assets in assembled v150 working tree: **159/159 present**.
- ZIP integrity (`unzip -t`): **PASS**.
- Patch scope: 4 replacement files; core `captureSnapshot`, spatial plotting, evidence and output-generation functions have no source changes relative to v150.

## Not claimed

Actual full-app Chromium visual smoke test was not completed: headless Chromium failed to complete startup in this environment. Therefore the browser-rendered layout on the user's exact device has not been independently confirmed. The button logic, persisted state and CSS/source contracts were verified with the test harness and static checks.
