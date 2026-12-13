# v171.0.0 — বাংলা Installation Guide

## ১. কোন Source-এর জন্য

এই cumulative package-এর ভিত্তি:

- Original source: `fantastic-tribble-main (26).zip`
- Consolidated lineage: v162, v163, v164, v165, v166, v167, v168, v169, v170
- New addition: v171.0.0 CAD Master Detailing Engine

তোমার GitHub repository যদি মূল Source-এর ওপর আগের upgrade-গুলো বসানো অবস্থায় থাকে, এই package সেই একই integration code-গুলোর cumulative revision দেয়।

## ২. Safe install

1. GitHub repository-এর বর্তমান branch/commit backup বা tag করে রাখো।
2. এই ZIP Extract করো।
3. Extract করা `PATCH/` folder-এর ভেতরের সব ফাইল তাদের **একই relative path** বজায় রেখে repository root-এ বসাও।
4. Existing matching file-এর ক্ষেত্রে package-এর cumulative version replace হবে; নতুন module file add হবে। কোনো file delete করার ধাপ নেই।
5. সব ২৩টি patch file একই commit-এ stage/commit/push করো।
6. GitHub Pages deployment সম্পন্ন হলে browser-এ Hard Refresh দাও। প্রয়োজন হলে PWA/Service Worker-এর পুরোনো cached app reload করে নতুন shell install করো।
7. Engineering Section খুলে Section 01 model calculate করো, current source providers update করো, তারপর Engineering Output Command Center থেকে `GENERATE COMPLETE OUTPUT + DETAILING` চালাও।
8. Downloaded Output ZIP-এ `11-CAD-MASTER-DETAILING-v171/` folder এবং তার `00-START-HERE/README-CAD-MASTER-v171.html` দেখো।

> GitHub web UI-তে ZIP-টিকে শুধু repository-তে archive হিসেবে upload করলে app code update হবে না। ZIP Extract করে `PATCH/`-এর file-গুলো repository root-এ বসাতে হবে।

## ৩. যে ৬টি file REPLACE হবে

- `advanced-workbench.js`
- `app.js`
- `engineering-output-command-center-v143.js`
- `index.html`
- `sw.js`
- `thunderstorm-energy-lab.js`

এগুলো v170 cumulative integration chain-এর অংশ; v171-এ output pipeline ও script/cache wiring আরও এগিয়েছে। Replace করার আগে local customization backup রাখবে।

## ৪. নতুন ADD file

`engineering-cad-master-engine-v171.js` নতুন engine। বাকি ১৬টি ADD file v162–v170 dependency chain-এর অংশ, যাতে মূল baseline থেকে একটি cumulative installation সম্ভব হয়।

## ৫. Output path ও overwrite policy

- পুরোনো CAD/BOQ/BBS/report output overwrite বা delete করা হয় না।
- v169 folder `09-UNIFIED-DESIGN-DETAILS-v169/` অক্ষত।
- v170 folder `10-DISCIPLINE-DETAILS-v170/` অক্ষত।
- v171 নতুন `11-CAD-MASTER-DETAILING-v171/` folder-এ artifact যোগ করে।
- Generated output bucket-এ একই path আগে থাকলে নতুন artifact skip হয় এবং gap/collision register-এ লেখা হয়।

## ৬. QA চালানোর নিয়ম

প্রয়োজন:

- Node.js
- Python 3
- `ezdxf==1.4.4` (DXF parser/round-trip QA-এর জন্য)

```bash
python -m pip install ezdxf==1.4.4
QA/run-qa-v171.sh
```

## ৭. Rollback

1. GitHub-এ v171 commit revert করো অথবা আগের backup commit restore করো।
2. Browser hard refresh করো।
3. পুরোনো app shell cache থেকে ফিরে এলে নতুন Service Worker activate হওয়া পর্যন্ত app reopen করো।
4. v171-generated output files downloaded ZIP-এর ভেতরে থাকে; source rollback-এ সেগুলো GitHub repository থেকে স্বয়ংক্রিয়ভাবে মুছে যায় না।
