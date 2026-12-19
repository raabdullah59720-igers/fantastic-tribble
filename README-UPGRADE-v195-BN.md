# TERRAVEX v195 · Integrated CAD Pack Download Recovery

## এই patch কী ঠিক করে

Screenshot-এর `Structural or architectural CAD Studio module is not loaded.` alert-এর প্রকৃত কারণ ছিল public API mismatch: Structural v189 এবং Architectural v190 module-এর ভেতরে `buildArtifacts()` generator ছিল, কিন্তু দুই module-এর public API object-এ function-টি expose করা হয়নি। ফলে monitor state পড়তে পারলেও integrated CAD pack orchestrator builder function পেত না এবং ZIP তৈরি শুরু করতে পারত না।

এই patch:

1. Structural v189 এবং Architectural v190 public API-তে `buildArtifacts()` expose করে।
2. একই function test surface-এও expose করে, যাতে API regression automated test-এ ধরা যায়।
3. Script order ঠিক করে: CAD master → structural module → architectural module → DXF intake → CAD pack orchestrator। সব script `defer` হওয়ায় document order বজায় থাকে।
4. Orchestrator-এ runtime diagnostic যোগ করে। Script একেবারে load না হলে এবং script load হলেও API অসম্পূর্ণ থাকলে আলাদা actionable error দেখায়।
5. Generated ZIP-এর PK signature, size ও content যাচাই করে download শুরু করে।
6. Download button-এর নিচে status line এবং ৩ মিনিটের repeat-download link রাখে। Browser-এর automatic download prompt/block-এর কারণে প্রথম click ব্যর্থ হলেও visible link-এ click করে একই ZIP আবার নামানো যায়।
7. Service-worker shell cache version bump করে, যাতে পুরোনো cached orchestrator/module আবার serve হওয়ার ঝুঁকি কমে।

## GitHub-এ ইনস্টল

1. ZIP extract করো।
2. ZIP-এর পাঁচটি application file GitHub repository root-এ upload করো এবং একই নামের file overwrite করো:
   - `index.html`
   - `engineering-structural-cad-studio-v189.js`
   - `engineering-architectural-cad-studio-v190.js`
   - `engineering-automation-orchestrator.js`
   - `sw.js`
3. GitHub Pages deployment সম্পন্ন হলে app/PWA বন্ধ করে আবার খোলো। Desktop Chrome-এ `Ctrl + Shift + R` দিয়ে hard refresh করো। Installed PWA stale shell দেখালে PWA window বন্ধ করে site পুনরায় খোলো; প্রয়োজন হলে site data/cache clear করে পুনরায় load করো।
4. Engineering section-এ design calculate/select করে `DESIGN INTELLIGENCE · AUTOMATED CHECKS & DRAWING ANNOTATIONS` খুলে `Download Integrated Structural + Architectural CAD Pack · DXF ZIP` চাপো।
5. `PACKAGE READY` status দেখালে automatic download শুরু হওয়ার কথা। না হলে status line-এর `Click here to download again` link-এ click করো।

## Scope ও সতর্কতা

এটি patch-only release; পুরো app ZIP নয়। Existing module filenames, public panel IDs এবং existing engineering calculation/drawing engines replace করা হয়নি। ZIP packaging flow-তে design revision ও CAD input fingerprint recheck বহাল আছে। Missing/invalid/stale engineering input HOLD হিসেবেই থাকবে; কোনো reinforcement, member size, pile capacity বা connection design নিজে থেকে অনুমান করে বসানো হবে না।

DXF/ZIP generation test পাস করা মানে drawing engineering-approved বা construction-ready নয়। Professional checking, project-specific design verification এবং AutoCAD desktop acceptance আলাদাভাবে করতে হবে।
