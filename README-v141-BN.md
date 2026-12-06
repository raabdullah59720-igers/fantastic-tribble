# TERRAVEX APEX v141 — Section 01 / Output Pack Reliability Upgrade

এটি একটি **upgrade-only patch**। এটি `fantastic-tribble-main (21).zip`-এর v140 source state ধরে তৈরি করা হয়েছে। সম্পূর্ণ application ZIP নয়।

## কোন অংশের bug fix করা হয়েছে

- `01 / PROJECT TYPE & STOREY INPUT`
- `SELECT ANY DESIGN → GENERATE OUTPUT PACK`
- দুই অংশের input → calculation → preview → composition → output dock / export state synchronization

## মূল পরিবর্তন

1. Section 01-এর বর্তমান form values-এর সঙ্গে Engineering Studio-এর সর্বশেষ calculated model মিলিয়ে status নির্ধারণ করা হয়। Storey, building type, footprint geometry, layout style এবং manual-dimension mode/মানের mismatch শনাক্ত হয়।
2. Manual dimensions-এর checkbox, dimension A/B, floor-to-floor height ও coverage change catalog preview/output refresh-এর সঙ্গে যুক্ত হয়েছে।
3. Catalog item staging-এর সময় stale Section 01 model থেকে preview তৈরি হয় না।
4. Generate Output Pack button synchronous Section 01 recalculation করে; তারপর preflight validation → composition build → apply → postflight validation হয়।
5. Validation ব্যর্থ হলে নতুন composition commit হয় না; আগের active design/pile selection/preview state restore করা হয়।
6. Double-click / repeated commit ঠেকাতে short single-flight lock রয়েছে।
7. Stale বা invalid Section 01 model হলে dock-এর DXF/report export buttons disabled থাকে এবং status message কারণ দেখায়।
8. Service Worker cache ও script version bump করা হয়েছে, যাতে browser v140-এর cached `advanced-workbench.js` চালিয়ে না যায়।

## Package structure

- `PATCH/` — repository root-এ সরাসরি বসানোর 3টি replacement file
- `QA/` — 2টি source-contract / helper-runtime test
- `DOCS/` — installation, rollback, QA ও devil’s-advocate review
- `PATCH-MANIFEST-v141.json`, `FILE-MANIFEST-v141.txt`, `SHA256SUMS-v141.txt` — file inventory ও hashes

সব tests deterministic source-level / Node VM tests। Live GitHub deployment বা real-user browser session চালানো হয়নি।
