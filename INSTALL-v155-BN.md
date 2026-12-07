TERRAVEX v155 INSTALLATION — বাংলা

এই প্যাকেজটি v154-এর ওপর incremental upgrade। v154-এর নতুন Engineering Live Output Centre shell, CSS এবং controller আগে থেকেই project-এ থাকতে হবে। v154 ইনস্টল করা না থাকলে আগে v154 package ইনস্টল করুন।

১) GitHub repository-র বর্তমান branch/commit backup করুন।
২) ZIP extract করুন।
৩) ZIP-এর root থেকে নিচের ৩টি runtime file project root-এ replace করুন:
   - advanced-workbench.js
   - index.html
   - sw.js
৪) ZIP-এর QA folder-টি repository root-এ upload করুন (runtime-এর জন্য বাধ্যতামূলক নয়; regression test-এর জন্য রাখুন)।
৫) README, QA report, rollback ও manifest ফাইলগুলো project documentation হিসেবে রাখতে পারেন।
৬) GitHub-এ commit/push করুন।
৭) Deployment শেষ হলে browser-এর পুরোনো tab বন্ধ করে নতুন করে site খুলুন এবং Ctrl + Shift + R চাপুন।
৮) PWA cache পুরোনো থাকলে service worker update হওয়া পর্যন্ত reload করুন।

ব্যবহার:
- Section 01-এ project type, storey ও footprint input দিয়ে Calculate করুন।
- 01B / CATEGORY-BASED DESIGN SELECTOR থেকে একটি বা একাধিক category design নির্বাচন করুন।
- নির্বাচিত design-এর preview 03 / LIVE 3D CONCEPT MASSING monitor-এ দেখা যাবে।
- 01B status-এ `01B → 03 SYNCED` দেখুন।
- Section 01 input পরিবর্তন করলে পুনরায় Calculate না করা পর্যন্ত preview stale হিসেবে চিহ্নিত থাকবে।
- Generate Output Pack চাপলে composition commit হবে এবং বিদ্যমান export workflow চালু থাকবে।
- Selection clear করলে monitor committed design অথবা Section 01 base massing-এ ফিরে যাবে।

সতর্কতা:
- পুরো application ZIP দিয়ে project overwrite করবেন না।
- শুধু উপরের ৩টি runtime file replace করুন।
- v154-এর `live-output-centre-v154.css` এবং `live-output-centre-v154.js` delete/rename করবেন না।
- 60 FPS target; বাস্তব FPS GPU, browser, model complexity ও display-এর ওপর নির্ভরশীল।
- Catalog preview schematic concept output; construction approval নয়।
