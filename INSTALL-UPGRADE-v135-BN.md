# TERRAVEX v135 Installation Guide (বাংলা)

## Baseline ও Package Type

এই ZIP-টি `fantastic-tribble-main (20).zip`-এর ওপর upgrade-only overlay। এতে v134-এর প্রয়োজনীয় 36-Shape Design Studio runtime এবং v135 Field Construction Documentation module একসঙ্গে আছে। এটি standalone app ZIP নয়।

## Replace files

- `index.html`
- `sw.js`

## Add files

- `footprint-design-studio-v134.js`
- `footprint-design-studio-v134.css`
- `field-construction-issue-v135.js`
- `field-construction-issue-v135.css`

QA / documentation files repository-তে রাখতে পারো; browser runtime-এ শুধু উপরের 6টি file প্রয়োজন (2 replace + 4 add)।

## Installation

1. Repository-র বর্তমান `index.html` ও `sw.js` আলাদা backup করো।
2. ZIP extract করে repository root-এ merge করো; same-name `index.html` ও `sw.js` replace করো।
3. নতুন JS/CSS files root-এ add করো। পুরোনো module বা unrelated asset delete করবে না।
4. Commit / push করে deployment সম্পন্ন করো। Browser-এ `Ctrl + Shift + R` দাও।
5. PWA পুরোনো cache ব্যবহার করলে আগে project JSON/data backup করো; তারপর DevTools → Application → Service Workers থেকে পুরোনো worker unregister করে app reload করো। নতুন cache name v135.

## ব্যবহার

1. `TERRAVEX Engineering Studio` খুলো।
2. `01 / PROJECT TYPE & STOREY INPUT`-এ design/category select করো।
3. `Generate Output Pack` চাপো।
4. একই page-এ নিচে `FIELD CONSTRUCTION DOCUMENTATION & COORDINATION PACK` panel দেখা যাবে।
5. Project identity, governing code, survey control/datum, origin, axis rotation, material specs, external reviews, method statement, BOQ, ITP, HSE, clash/RFI ও handover fields পূরণ করো।
6. Survey/setting-out CSV absolute coordinates পেতে হলে coordinate system, survey control reference, benchmark/RL, local origin, axis rotation এবং externally reviewed survey status/reference সব পূরণ করতে হবে। না হলে export-এ BLOCKED লেখা থাকবে।
7. `Generate A–Z Field Pack ZIP` চাপো। ZIP-এ HTML report, JSON, CSV registers, available concept SVGs এবং local-XY concept footprint DXF থাকবে।
8. HTML report খুলে Print → Save as PDF ব্যবহার করতে পারো। Print preview-তে paper size `A3 landscape` নির্বাচন করো।
9. `G-999` Readiness Gates এবং `NOT FOR CONSTRUCTION` সতর্কতা পরীক্ষা করো। Missing discipline sheet-কে approved drawing ধরে কাজ করবে না।

## QA commands (Node.js 18+)

```bash
node qa-footprint-engineering-v133.cjs
node test-v132-footprint-visual-fidelity.cjs
node test-v132-ui-event-path.cjs
node qa-footprint-design-studio-v134.cjs
node qa-field-construction-issue-v135.cjs
```

## Rollback

`ROLLBACK-v135-BN.md` অনুসরণ করো।
