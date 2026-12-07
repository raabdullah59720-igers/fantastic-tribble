# TERRAVEX v151 — Monitor Input Panel Minimize/Restore

## এই patch কী করবে

- LIVE 3D monitor-এর ওপর থাকা `BUILDING INPUT LAYERS · v149` panel প্রথমবার ছোট `INPUTS +` control হিসেবে থাকবে, যাতে building view ঢাকা না পড়ে।
- `INPUTS +` চাপলে সম্পূর্ণ input register, quick values, all-input details এবং field-readiness checks খুলবে।
- `MIN −` চাপলে আবার compact অবস্থায় যাবে।
- Expanded/collapsed পছন্দ browser local storage-এ সংরক্ষিত থাকবে এবং monitor refresh/page reload-এর পরও থাকবে।
- মূল input capture, spatial marker, evidence, report বা output-generation logic পরিবর্তন করা হয়নি।

## Installation

এই patch **v150 Live 3D Performance Upgrade-এর ওপর** তৈরি। v150 ইতিমধ্যে repository-তে বসানো থাকলে:

1. ZIP extract করুন।
2. `PATCH` folder-এর চারটি ফাইল repository root-এ upload করুন।
3. একই নামের ফাইলগুলো replace/overwrite করুন।
4. অন্য কোনো app file delete বা rename করবেন না।
5. GitHub-এ commit/push করুন।
6. App খুলে `Ctrl + Shift + R` দিয়ে hard refresh করুন।

যে চারটি root-level file replace হবে:

- `field-design-input-bridge-v149.js`
- `field-design-input-bridge-v149.css`
- `index.html`
- `sw.js`

## ব্যবহার

- ছোট `INPUTS +` button: register expand করবে।
- বড় panel-এর `MIN −` button: panel minimize করবে।

কোনো কারণে browser storage unavailable থাকলেও control কাজ করবে; তখন পছন্দটি page reload-এর পর সংরক্ষিত নাও থাকতে পারে।
