# v170.0.0 — বাংলা Installation Guide

## এই ZIP কোন Source-এর জন্য

- Base: `fantastic-tribble-main (26).zip`
- Cumulative target: v170.0.0
- Patch content: ২২টি Repository file (১৬ ADD + ৬ REPLACE)
- Deleted repository files: ০

এই ZIP-টি original (26) base repository থেকে v170-এ এক ধাপে যেতে cumulative করা হয়েছে। ইতিমধ্যে v169 পর্যন্ত upgrade করা repository-তেও একই cumulative file set apply করা যায়; তবে আগে নিজের স্থানীয়/custom change backup করো।

## Installation

1. GitHub Repository-এর একটি backup branch বা ZIP backup রাখো।
2. এই ZIP extract করো।
3. `PATCH/` folder-এর ভেতরের ২২টি file-ই upload করো। Folder structure অক্ষত রাখবে।
4. `PATCH-MANIFEST-v170.json` অনুযায়ী:
   - `ADD`: নতুন file হিসেবে যোগ হবে।
   - `REPLACE`: ওই exact source file-এর cumulative v170 version বসবে।
5. কোনো পুরোনো repository file delete করবে না।
6. সব file একসঙ্গে commit/push করো। GitHub Pages deployment শেষ হলে browser hard refresh করো।

GitHub-এর সাধারণ web upload flow-তে ZIP archive-টি সরাসরি repository root-এ রেখে দিলে source file extract/merge হয় না। Extract করে `PATCH/`-এর contents repository root-এ একই relative path-এ upload করতে হবে।

## পরিবর্তিত Integration Files

`REPLACE` operation-এ ৬টি file আছে:

- `advanced-workbench.js`
- `app.js`
- `engineering-output-command-center-v143.js`
- `index.html`
- `sw.js`
- `thunderstorm-energy-lab.js`

এগুলোতে আগের feature ও upgrade integration-সহ cumulative source আছে। তবু customized local changes থাকলে compare/merge ছাড়া সরাসরি replace কোরো না।

## নতুন Dependency Files

v162, v163, v164, v165, v168, v169 এবং v170-এর JS/CSS/JSON dependencies একত্রে `PATCH/`-এ রাখা হয়েছে। আলাদা পুরোনো patch ZIP থেকে ফাইল খুঁজে যোগ করার দরকার নেই।

## Output Generate

1. App খুলে Project-এর Section 01 canonical model update/calculate করো।
2. প্রয়োজনীয় floor coordination, Live 3D, Mansion/Structural, Foundation এবং Reinforcement report নতুন model revision-এর সঙ্গে refresh করো।
3. Engineering Output Command Center খুলে `GENERATE COMPLETE OUTPUT + DETAILING` চালাও।
4. Main output ZIP-এ `10-DISCIPLINE-DETAILS-v170/` folder খুঁজে দেখো।
5. `05-REGISTERS/`-এর Coverage, Drawing Index, Source Evidence ও gap register পড়ো।

কোনো required provider/report unavailable বা stale হলে corresponding detailed drawing block হবে; explicit HOLD sheet/gap register আসবে।

## Rollback

- GitHub commit history থেকে আগের commit-এ revert করো, অথবা backup branch restore করো।
- শুধু কয়েকটি JS file delete করে rollback কোরো না; `index.html`, `sw.js` এবং integration source-ও একই version-এ ফিরতে হবে।

## Deployment Note

এই session-এ full GitHub Pages runtime / user browser acceptance test করা যায়নি। Upload-এর পর browser devtools console, Service Worker update, main output generation এবং sample DXF open/plot manually যাচাই করো।
