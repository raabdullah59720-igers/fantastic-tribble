# v184 GitHub Installation Guide (বাংলা)

## Package summary

- Release: `v184.0.0`
- Base: `fantastic-tribble-main (26).zip`-এর ওপর তৈরি v183 cumulative package
- PATCH files: 29
- ADD: 23
- REPLACE: 6
- DELETE: 0

## Upload পদ্ধতি

1. বর্তমান GitHub repository-র একটি backup/branch তৈরি করুন।
2. Download করা ZIP Extract করুন।
3. Extract folder-এর `PATCH/` খুলুন।
4. `PATCH/`-এর ভিতরের file এবং folder-গুলো repository root-এ একই relative path-এ copy করুন। `PATCH` নামের folder-টি repository-র ভেতরে আলাদা করে upload করবেন না।
5. একই path-এর 6টি cumulative integration file replace হবে। বাকি 23টি file নতুনভাবে add হবে। কোনো পুরোনো file delete করতে হবে না।
6. একবারে একটি commit/push দিন। GitHub Pages deploy শেষ হলে browser hard refresh করুন। PWA install করা থাকলে পুরোনো Service Worker cache সরিয়ে নতুন cache load হয়েছে কি না পরীক্ষা করুন।

## REPLACE হওয়া 6টি integration file

- `advanced-workbench.js`
- `app.js`
- `engineering-output-command-center-v143.js`
- `index.html`
- `sw.js`
- `thunderstorm-energy-lab.js`

এই file-গুলো v183 cumulative base থেকে v184 integration-সহ দেওয়া হয়েছে। আপনার নিজের local edits থাকলে সরাসরি overwrite না করে আগে diff/merge করুন। `REPLACE` মানে এই package-এ একই path-এর cumulative version দেওয়া হয়েছে; আপনার আলাদা unpublished পরিবর্তন স্বয়ংক্রিয়ভাবে merge হবে না।

## নতুন v184 feature file

- `engineering-intelligent-room-layout-v184.js`
- `engineering-intelligent-room-layout-v184.css`

এগুলো index ও Service Worker-এ যুক্ত করা আছে। নতুন আলাদা top-level panel তৈরি হয়নি; Mansion Studio / Engineering Development-এর v183 host-এর ভেতরে `02C / INTELLIGENT ROOM LAYOUT & ADJACENCY` internal subpanel mount হয়।

## ব্যবহার

1. App-এ Section 01 project calculate করুন এবং বর্তমান model metre unit-এ valid আছে কি না নিশ্চিত করুন।
2. Mansion Studio-এর fresh room-area programme তৈরি করুন; অথবা বর্তমান v172 geometry JSON editor-এ সঠিক revision-এর template রাখুন।
3. `02C / INTELLIGENT ROOM LAYOUT & ADJACENCY` খুলুন।
4. `Create constraints template` চাপুন।
5. JSON-এ floor অনুযায়ী `entryRoomId`, `entranceSide`, `requiredAdjacencies`, `preferredAdjacencies`, `forbiddenAdjacencies`, `minimumCorridorWidthM` এবং `roomRules` পূরণ করুন।
6. `Generate adjacency-aware layout` চালান। Layout schematic হিসেবে v172 geometry editor-এ লেখা হবে এবং v172 validator দিয়ে যাচাই হবে।
7. বর্তমান geometry পরীক্ষা করতে `Analyze current room adjacency` চালান। Door access কেবল explicit v172 DOOR opening ও matching wall থাকলে geometric graph হিসেবে যাচাই হবে।
8. `Engineering Output Command Center → GENERATE COMPLETE OUTPUT + DETAILING` চালান। নতুন folder `14-INTELLIGENT-ROOM-LAYOUT-v184/` পাওয়া যাবে।

## Replace/overwrite protection

- Floor-এ আগের room/wall/opening geometry থাকলে `replaceExisting` explicit না দিলে v184 layout generation বন্ধ করবে।
- Existing explicit openings থাকলে শুধু `replaceExisting=true` দিলেও generation বন্ধ থাকবে; কারণ পুরোনো opening-এর `wallId` নতুন wall ID-তে নিরাপদে remap করা হয়নি। Backup ও deliberate remap ছাড়া সেগুলো discard করা হবে না।
- Output Command Center-এ একই artifact path আগে থাকলে নতুন file skip করে collision gap লিখবে; existing generated artifact overwrite করবে না।
- v162–v183 dependency files delete করবেন না।

## QA run

Repository root থেকে বা package-এর QA directory থেকে:

```bash
bash QA/run-qa-v184.sh PATCH
```

এতে JS syntax, v184 static/geometry checks, v184 DXF round-trip এবং cumulative v183 regression run হবে। Python 3 ও `ezdxf` লাগবে।
