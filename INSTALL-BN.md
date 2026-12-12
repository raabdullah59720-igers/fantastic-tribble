# v167.0.0 Installation Guide (Bangla)

## পূর্বশর্ত

এই patch-টি TerraVex-এর v166.0.0 পর্যন্ত upgrade chain ইনস্টল করা repository-এর জন্য তৈরি। মূল source ZIP-এ সরাসরি শুধু v167 বসালে v162–v166-এর প্রয়োজনীয় dependency অনুপস্থিত থাকতে পারে।

## GitHub Upload

1. ZIP Extract করুন।
2. `PATCH/` folder খুলুন।
3. এর ৩টি ফাইল GitHub repository-এর root-এ একই path-এ upload/replace করুন:
   - `index.html`
   - `advanced-workbench.js`
   - `sw.js`
4. v162–v166 থেকে আসা আগের addon files (বিশেষ করে Engineering Verification / Computational Design / Output files) delete করবেন না।
5. GitHub-এ Commit changes / Push করুন এবং Pages deployment complete হলে site hard refresh করুন (`Ctrl + Shift + R`)।
6. পুরোনো Service Worker cache থাকলে site-এর browser storage থেকে পুরোনো cache clear করে পুনরায় load করুন; নতুন cache name `terravex-apex-shell-v167-0-0-category-selector-live3d-sync`।

## ব্যবহার

1. Section 01-এর plot/building inputs সম্পূর্ণ করে Calculation চালান।
2. `01B / CATEGORY-BASED DESIGN SELECTOR` খুলুন।
3. প্রয়োজনীয় category cards থেকে design যোগ করুন; composition basket-এ নির্বাচিত item দেখুন।
4. `03 / LIVE 3D CONCEPT MASSING` monitor-এ model update দেখুন।
5. status-এ `01B → 03 SYNCED · VERIFIED IDENTITY` না আসা পর্যন্ত selection-কে synchronized ধরে নেবেন না। `PENDING`, `BLOCKED` বা `ERROR` এলে Section 01 model / input / monitor readiness পরীক্ষা করুন।
6. Basket chip-এর `×` দিয়ে কোনো design remove করলেও monitor নতুন composition-এ synchronize হবে।
7. `Clear` দিলে staged/committed selection clear হয়ে Section 01 base massing restore হবে।

## Troubleshooting

- `PREVIEW HELD`: Section 01-এর current model অনুপস্থিত বা stale; Section 01 calculate করুন।
- `SYNC BLOCKED`: selector snapshot ও renderer manifest এক নয়; page reload করে আবার selection দিন।
- পুরোনো design দেখা গেলে: `Ctrl + Shift + R` দিন এবং Service Worker cache update হয়েছে কি না দেখুন।
- 3D WebGL unavailable হলে 2.5D fallback দৃশ্য থাকবে; sync identity gate একইভাবে কাজ করার কথা।

## Rollback

GitHub commit history থেকে আগের `index.html`, `advanced-workbench.js` ও `sw.js` restore করুন। অন্য v162–v166 files সরানোর প্রয়োজন নেই।
