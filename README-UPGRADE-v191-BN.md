# TERRAVEX v191 · Design Intelligence + Integrated Structural / Architectural CAD

## কী যোগ/পরিবর্তন হয়েছে

এই patch বিদ্যমান Engineering Section-এর **STRUCTURAL DESIGN & CAD AUTOMATION STUDIO**-কে `SELECT ANY DESIGN → GENERATE OUTPUT PACK` workflow-এর সঙ্গে যুক্ত করে। Studio-টি design selector/output-pack অংশের নিচে থাকে; নতুন top-level navigation তৈরি করা হয়নি।

Studio-তে আগের ৭টি structural input category এবং ১৩টি architectural drawing input category একত্রে থাকে। উভয় discipline-এর live monitor ও saved input selected catalogue design এবং current model revision-এর সঙ্গে bind করা হয়। অন্য design নির্বাচন করলে আগের design-এর input ভুল করে পুনর্ব্যবহার না করে stale/HOLD হিসেবে চিহ্নিত হয়।

`GENERATE OUTPUT PACK` এবং `DESIGN INTELLIGENCE · AUTOMATED CHECKS & DRAWING ANNOTATIONS`-এর integrated CAD pack action-এ saved structural ও architectural inputs একই revision fingerprint-এর অংশ হয়। ফলে model/design/input পরিবর্তনের পরে পুরোনো generated pack পুনর্ব্যবহার করা হয় না। Output-এ ৭টি structural এবং ১৩টি architectural R2000/mm DXF sheet, registers, report ও manifest যুক্ত হয়। মূল Complete Field Package pipeline-এও একই output steps অন্তর্ভুক্ত।

Field-package DXF validator এখন legacy AC1009/R12 এবং AC1015/R2000 উভয় ফরম্যাট গ্রহণ করে; unit integrity validation বজায় থাকে। Service Worker cache version v209 করা হয়েছে এবং নতুন assets shell cache-এ যোগ হয়েছে।

## GitHub-এ প্রয়োগ

1. ZIP extract করো।
2. Extract করা ১০টি runtime file তোমার GitHub repository-র root directory-তে copy করো।
3. একই নামের ৫টি existing file overwrite করো; বাকি ৫টি নতুন file root-এ add করো।
4. GitHub-এ commit/push করো। GitHub Pages deployment শেষ হলে browser-এ hard refresh করো। PWA/service-worker cache থাকলে পুরোনো tab বন্ধ করে site পুনরায় খোলো।

**এটি patch-only package, সম্পূর্ণ app নয়।** ZIP-এর সব runtime file root-এ রাখবে; কোনো subfolder-এর ভেতরে রেখে upload করবে না।

## Engineering limitation

DXF-এ কেবল explicit user-entered geometry/dimensions ব্যবহার করা হয়। Required source input অনুপস্থিত, stale বা invalid হলে ওই drawing-এ HOLD/required-input note থাকবে। এই patch নিজে থেকে rebar size/spacing, pile/soil capacity, member capacity, connection adequacy, code compliance বা construction approval অনুমান/সার্টিফাই করে না। Drawing issue করার আগে qualified architect/structural engineer-এর independent review আবশ্যক।
