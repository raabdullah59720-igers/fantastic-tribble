# v142 Install Guide (বাংলা)

## কোন source-এর জন্য

এই v142 হলো **একটি cumulative upgrade package**। এটি `fantastic-tribble-main (21).zip` source-এর জন্য তৈরি; আগের v139/v140/v141 patch-গুলোর প্রাসঙ্গিক পরিবর্তনও এই সাতটি replacement file-এ একত্র করা হয়েছে। তাই একই সাতটি file-এর জন্য পুরোনো patch আলাদা করে আবার install করতে হবে না। অন্য source revision-এ blindly বসাবেন না।

## Installation

1. GitHub repository-র বর্তমান working version-এর backup/ZIP নিন। অন্তত নিচের সাতটি file আলাদা backup রাখুন।
2. `TERRAVEX-UNIFIED-ENGINEERING-MODEL-UPGRADE-v142.zip` extract করুন।
3. Extracted `PATCH/` folder-এর সাতটি file repository root-এ একই নামের file দিয়ে replace করুন:
   - `advanced-workbench.js`
   - `index.html`
   - `sw.js`
   - `footprint-geometry-library-v128.js`
   - `footprint-design-studio-v134.js`
   - `building-floor-coordination-v111.js`
   - `architecture-form-studio.js`
4. `PATCH/` directory-কে repository-তে nested folder হিসেবে রাখবেন না। সাতটি file root-এ যাবে।
5. আগের সব অন্য JS/CSS/JSON, Engineering modules, v134–v141 overlays, v138 Output Command Center এবং panel assets অক্ষত রাখুন। কোনো পুরোনো unrelated module delete করবেন না।
6. Commit/push করে GitHub Pages deploy সম্পন্ন করুন।
7. App খুলে `Ctrl + Shift + R` দিন। Service Worker update হয়ে নতুন v142 cache ব্যবহার করবে। পুরোনো view থাকলে tab বন্ধ করে আবার খুলুন।

## Manual input workflow

- `01 / PROJECT TYPE & STOREY INPUT` খুলুন।
- Building type, storeys ও footprint geometry নির্বাচন করুন।
- নিজের মাপ দিলে **Use user-entered project dimensions** checkbox-এ tick দিন; তারপর dimension A/B (shape অনুযায়ী), floor-to-floor height এবং site coverage লিখুন।
- Square, Circle এবং regular polygon-এ dimension B প্রযোজ্য নয়; shape অনুযায়ী side/diameter field ব্যবহার হবে।
- Checkbox বন্ধ থাকলে typology-based automatic assumptions ব্যবহার হবে। এটি ইচ্ছাকৃত Auto mode—এ অবস্থায় manual input values project model-এ প্রয়োগ হবে না।
- Calculate / Run Scenario চাপুন। Output Pack-এ `SECTION 01 CURRENT` status না দেখালে stale/invalid model দিয়ে pack তৈরি হবে না; status reason দেখুন।

## Generate Output Pack এবং CAD

1. `SELECT ANY DESIGN → GENERATE OUTPUT PACK` থেকে এক বা একাধিক category-র design যোগ করুন।
2. `Generate Output Pack` চাপুন। App current input থেকে recalculation, preflight validation, composition build এবং postflight revision validation করবে। কোনো ধাপ fail হলে নতুন pack commit হবে না।
3. Section 01-এর canonical 2D Plan DXF ও 3D Massing DXF export করুন; Output Pack-এর DXF-ও একই unified model revision-এ তৈরি হয়।
4. AutoCAD-এ DXF open করুন। প্রয়োজন হলে `ZOOM` → `EXTENTS`; 3D massing-এর জন্য `3DORBIT` ব্যবহার করুন। Main Engineering DXF unit metre (`$INSUNITS=6`)।
5. Architecture Form Studio-র historical multi-sheet DXF millimetre-based (`$INSUNITS=4`); import করার সময় drawing unit আলাদা করে যাচাই করুন।

## Extracted files ও sample drawings

- Install করার সাতটি file `PATCH/` folder-এ আলাদা extracted অবস্থায় আছে।
- QA sample 2D ও 3D DXF `QA/SAMPLE-CAD-OUTPUTS/`-এ আছে। এগুলো test fixture; নিজের project drawing নয়।
- QA scripts deploy-এর জন্য প্রয়োজন নেই; চাইলে repository root থেকে চালাতে পারবেন।

## QA test (ঐচ্ছিক)

Node.js 18+ ব্যবহার করুন। Repository root থেকে PowerShell:

```powershell
node .\QA	est-unified-model-and-dxf-v142.cjs
node .\QA	est-concept-catalog-render-v142.cjs
node .\QA	est-manual-input-outputpack-v142.cjs
node .\QA	est-companion-modules-v142.cjs
node .\QA	est-footprint-analysis-compat-v142.cjs
node .\QA	est-footprint-studio-compat-v142.cjs
```

Independent DXF parser audit-এর জন্য Python environment-এ `python -m pip install ezdxf` করে:

```powershell
python .\QAudit-generated-dxf-v142.py .\generated-dxf
```

QA test files app-এর runtime dependency নয়। এগুলো deploy করার প্রয়োজন নেই।

## Rollback

Backup থেকে `advanced-workbench.js`, `index.html`, `sw.js`, `footprint-geometry-library-v128.js`, `footprint-design-studio-v134.js`, `building-floor-coordination-v111.js`, `architecture-form-studio.js` ফিরিয়ে দিন। তারপর redeploy ও hard refresh করুন। অন্য module মুছবেন না।
