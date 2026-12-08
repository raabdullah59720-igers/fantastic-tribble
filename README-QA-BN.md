# QA ফাইল চালানোর নির্দেশনা (বাংলা)

এই folder-এর test scripts কেবল QA/support-এর জন্য। `PATCH/` folder-এর application files-ই deployment patch। `engineering-field-construction-sheets-v158.js` এখানে **QA-only reference dependency** হিসেবে আছে; deployed app-এ থাকা v158.1.0 file replace করার জন্য নয়।

## Local test

Node.js 22 বা সমতুল্য current Node runtime ব্যবহার করুন।

1. Field engine test:
   `node test-field-execution-detail-engine-v159.1.cjs`
2. Bridge integration test:
   `node test-field-execution-bridge-integration-v159.1.cjs`
3. ZIP/lifecycle stability test:
   `node test-output-command-center-stability-v159.1.cjs`
4. Existing UI/service-worker comparison:
   `TVX_ROOT=/path/to/full-terravex-app TVX_BASELINE_ROOT=/path/to/extracted-baseline node test-existing-workspace-regression-v159.1.cjs`
5. Full package runtime harness:
   `TVX_ROOT=/path/to/full-terravex-app TVX_OUT_DIR=/path/to/test-output node test-field-package-runtime-v159.1.cjs`

Windows PowerShell-এ environment variable সেট করার syntax আলাদা: `$env:TVX_ROOT="C:\path\to\terravex"`।

`test-field-package-runtime` isolated DOM/VM harness; এটি hosted browser, actual user interaction বা AutoCAD desktop GUI খুলে পরীক্ষা করে না। Test fixture-এ missing project inputs থাকলে gap register-এ সেগুলো থাকা স্বাভাবিক।

`RESULT-*.json` files packaged regression result snapshot। DXF ZIP audit result-এ `ezdxf` 1.4.4 parser ব্যবহৃত হয়েছে।
