# Installation Guide — v160.0.1 Field Sheet Output Hotfix

**Target:** TerraVex v160.0.0 deployment

1. বর্তমান repository backup/commit করুন।
2. `PATCH/` থেকে পাঁচটি ফাইল repository root-এ overwrite/upload করুন।
3. GitHub Pages বা আপনার hosting deploy শেষ হলে browser-এ `Ctrl+Shift+R` দিন।
4. `ENGINEERING OUTPUT COMMAND CENTER` খুলুন।
5. Preflight-এ `Field Engineering Sheet Engine`, `Field Execution Engine`, `Field Input Bridge` ready দেখুন।
6. `Generate Field Package` চালান।
7. ZIP খুলে `02-FIELD-SHEETS/`-এর combined DXF, index JSON, relative level CSV ও `DISCIPLINE/` DXF যাচাই করুন।

## Rollback

আগের v160.0.0 commit থেকে এই চারটি ফাইল restore করুন: `engineering-output-command-center-v143.js`, `field-design-input-bridge-v149.js`, `index.html`, `sw.js`। এরপর redeploy এবং hard reload করুন।

`engineering-field-construction-sheets-v158.js` support copy-টি v160.0.0-এ ব্যবহৃত API 158.1.0-এরই; চাইলে আগের exact file restore করতে পারেন।
