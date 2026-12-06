# TERRAVEX — Engineering Live Output Centre v147

## এই আপগ্রেডে কী বদলাবে

পুরোনো `LIVE OUTPUT MONITOR · SIDE PREVIEW`-এর বদলে `ENGINEERING LIVE OUTPUT CENTRE` হবে। পুরোনো preview renderer বা data-flow নকল করে নতুন আলাদা engine বানানো হয়নি; বিদ্যমান 3D/2D card, controls, output actions এবং composition workflow-এর একই DOM nodes নতুন panel-এ mount হবে। এতে duplicate renderer/listener তৈরির ঝুঁকি কমে এবং আগের integration বজায় থাকে।

## GitHub-এ ইনস্টল

1. ZIP extract করুন।
2. `PATCH/` folder খুলুন।
3. `PATCH/`-এর আটটি ফাইল repository root-এ একই নামের ফাইলের জায়গায় replace করুন।
4. অন্য কোনো project file delete বা rename করবেন না।
5. সব আটটি file একই commit-এ upload করুন; আংশিকভাবে upload করবেন না।
6. GitHub Pages deploy শেষ হলে browser-এ hard refresh করুন। PWA ব্যবহার করলে app বন্ধ করে আবার খুলুন, যাতে v147 service-worker shell সক্রিয় হয়।

## Patch file list

- `index.html`
- `advanced-workbench.js`
- `advanced-workbench.css`
- `sw.js`
- `footprint-live3d-shape-visual-repair-v132.js`
- `site-plotting-animation-studio-v118.js`
- `site-plotting-animation-studio-v119.js`
- `site-plotting-animation-studio-v120.js`

`QA/` folder-এর test script শুধু local verification-এর জন্য; repository root-এ app file হিসেবে upload করার প্রয়োজন নেই। QA report ও SHA256 checksum যাচাইয়ের জন্য।

## গুরুত্বপূর্ণ

এটি patch-only upgrade, full app নয়। Existing app-এর repository root-এ বসাতে হবে। Upload-এর আগে নিজের repository-র backup/commit রাখা ভালো।
