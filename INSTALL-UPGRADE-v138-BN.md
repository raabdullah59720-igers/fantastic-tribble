# TERRAVEX v138 — Installation Guide (বাংলা)

## পূর্বশর্ত

এই patch-টি `fantastic-tribble-main (20).zip` source baseline এবং বর্তমান v134, v135, v136, v137.1 overlays-সহ app-এর জন্য। পুরোনো overlay-গুলো delete বা rollback করে তারপর v138 বসাবেন না।

## ১. Backup

প্রথমে Git commit বা local backup নিন। অন্তত এই দুটি file-এর copy রাখুন:

- `index.html`
- `sw.js`

## ২. ZIP Extract ও file placement

ZIP-এর runtime files repository-এর সেই directory-তে রাখুন যেখানে app-এর main `index.html` আছে।

**Replace করুন:**

- `index.html`
- `sw.js`

**নতুন হিসেবে Add করুন:**

- `engineering-output-command-center-v138.js`
- `engineering-output-command-center-v138.css`
- `engineering-output-zip-worker-v138.js`

`index.html` ও `sw.js`-এর অন্য existing changes থাকলে সরাসরি replace করার আগে diff দেখে নিন; এই patch-এর versions v137.1 integrated source-এর ওপর তৈরি।

## ৩. যেসব file মুছবেন না

- `advanced-workbench.js`
- `footprint-*` v128–v137.1 runtime files
- v134 footprint design studio assets
- v135 field construction issue assets
- v136 design output fidelity assets
- অন্যান্য Engineering, solver, floor-coordination, reinforcement ও PWA assets

এগুলো v138-এর dependency বা আগের feature।

## ৪. Deploy ও cache refresh

1. সব পাঁচটি runtime file একই deploy root-এ upload করুন।
2. Git commit/push করে Pages deployment শেষ করুন।
3. App খুলে hard refresh (`Ctrl + Shift + R`) দিন।
4. Browser DevTools → Network-এ এই তিনটি নতুন v138 asset status 200 কিনা দেখুন।
5. পুরোনো cached app দেখালে Service Worker নতুন v138 cache activate হয়েছে কিনা পরীক্ষা করুন; প্রয়োজন হলে DevTools → Application → Service Workers থেকে পুরোনো worker unregister করে online অবস্থায় reload করুন।

## ৫. কোথায় পাবে

Engineering Section খুললে Section 01-এর Engineering Report / Output block-এর পর, Project Type & Storey Input panel-এর আগে:

**ENGINEERING OUTPUT COMMAND CENTER**

## ৬. ব্যবহার

1. Section 01-এ project type, plot/footprint, storey ও dimensions নির্বাচন করুন।
2. `Calculate` চালিয়ে বর্তমান Section 01 model তৈরি করুন।
3. Output Command Center থেকে `Check Output Readiness` চাপুন।
4. সাধারণ drawing/report set-এর জন্য `Generate Standard Output ZIP` ব্যবহার করুন।
5. Floor coordination, catalog composition, existing foundation/reinforcement/workspace evidence-সহ বড় package চাইলে `Generate Advanced Output ZIP` ব্যবহার করুন।
6. ZIP খুলে প্রথমে `00-START-HERE/README-OPEN-FIRST.html` এবং `OUTPUT-MANIFEST.json` পড়ুন।
7. `05-ENGINEERING-EVIDENCE/OUTPUT-GAP-REGISTER.csv`-এ missing/blocked discipline বা evidence দেখুন।

## ৭. Performance ও freshness

- একই page session-এ একই fingerprint ও একই output mode পুনরায় generate করলে cached ZIP download হবে।
- Section 01 input, catalog, solver, saved audit, reinforcement বা floor-coordination state বদলালে cache invalidate হবে।
- Generation চলাকালে model বদলে গেলে output stale ধরা হবে এবং ZIP issue হবে না।
- Export orchestration পুরোনো CAD builders-কে নিজে থেকে rerun করতে পারে না; এগুলো stage করে চালায়। Solver নিজে থেকে চালানো হয় না। সর্বশেষ discipline calculation চাইলে আগে সংশ্লিষ্ট module run করুন।
- বর্তমান resource limit: ২৪ MB per artifact, ৮০ MB total ZIP।

## ৮. Expected limitations

Worker ZIP assembly করে; existing model/CAD builders main thread-এ synchronous। বড়/জটিল model-এ কোনো একটি builder call-এর সময় অল্প UI pause হতে পারে। Browser-native GPU rendering বা AutoCAD/Revit round-trip এই package দিয়ে certify হয় না।
