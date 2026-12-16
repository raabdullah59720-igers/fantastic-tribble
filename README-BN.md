# TERRAVEX v187.1.0 QA files

এই folder-এর test files runtime dependency নয়। GitHub Pages app চালাতে `QA/` upload করার দরকার নেই।

## Repository/source test

```bash
node QA/verify-root-overlay.cjs
node QA/preflight-live-repo.cjs /path/to/cloned/repository
node QA/test-design-intelligence-field-cad-v1871.cjs /path/to/unpatched/fantastic-tribble-main
```

প্রথম command package-এর নিজস্ব root layout/hash যাচাই করে। দ্বিতীয় command তোমার local clone-এর `index.html` ও `sw.js` original baseline বা আগের v187.0.0 known state কি না যাচাই করে; অচেনা hash হলে direct replace না করে MERGE REQUIRED দেখাবে।

## Chromium download test

Python Playwright + Chromium এবং original unpatched source folder লাগবে:

```bash
TERRAVEX_SOURCE_ROOT=/path/to/unpatched/fantastic-tribble-main python QA/browser-download-smoke-v1871.py
```

Browser suite source v171/v172/v185/v186/v113 engines load করে, QA Section 01 provider fixture ব্যবহার করে এবং Chromium-এর actual download events ও downloaded ZIP integrity পরীক্ষা করে। Production user's data বা live GitHub Pages deployment এই fixture test-এর অংশ নয়।
