# DEVIL'S ADVOCATE — TERRAVEX v158.0.2

এই রিপোর্টে উদ্দেশ্য হলো output কোথায় ভুলভাবে অতিরিক্ত অর্থ বহন করতে পারে তা চিহ্নিত করা।

## 1. “12 discipline panel” মানেই 12টি construction drawing নয়

বর্তমান Field Engineering DXF-এ 12টি discipline card আছে। এগুলো source-field summary, status, note এবং limited module output দেখায়। এগুলো প্রতিটি discipline-এর dimensioned plan, section, detail, installation drawing বা signed calculation নয়। Sheet title/readme-তে “coordination data sheets” বলা হয়েছে যাতে output-কে ভুল করে construction detail drawing বলা না হয়।

## 2. Input উপস্থিত থাকা মানে engineering validation নয়

মাঠের engineer যদি soil capacity, steel grade, pipe diameter, load বা coordinate field-এ value লেখেন, app সেটি trace/register করতে পারে। কিন্তু input presence মানে value যাচাইকৃত, উপযুক্ত বা adopted code-compliant—এমন নয়। Source evidence ও responsible engineer sign-off প্রয়োজন।

## 3. Geometry/model সীমাবদ্ধতা

Master DXF-এ 2D plan, conceptual 3D massing এবং tested monitor geometry রয়েছে। Field sheet নিজে কোনো missing foundation, full rebar cage, MEP routing, fire protection network, clash-free BIM বা construction sequence geometry তৈরি করে না। 16 style-এর 6টি পরীক্ষায় hold হয়েছে কারণ তাদের required geometry/model link অনুপস্থিত ছিল।

## 4. Levels / survey datum

L00–L100 schedule floor count × floor-to-floor height থেকে model-relative elevation হিসাব করে। এটি site RL নয়। Benchmark, vertical datum, survey control, geoid/CRS transformation বা as-built survey data ছাড়া actual site level হিসেবে ব্যবহার করা যাবে না।

## 5. Units mismatch-এর ঝুঁকি

Master model DXF metre units-এ; Field Engineering sheet millimetre units-এ। ভুল ফাইলে XREF/insert করলে scale 1000× ভুল হতে পারে। App আলাদা ফাইল দেয়; ব্যবহারকারীকে import/attach করার সময় units সচেতনভাবে বাছাই করতে হবে।

## 6. DXF parser pass ≠ AutoCAD acceptance

R12/AC1009 file independent parser-এ clean হওয়া syntax/structure-level evidence। Font substitution, SHX availability, annotation scaling, plot style, layer visibility, layout viewport এবং AutoCAD build-specific behaviour এখনও Autodesk desktop-এ দেখা হয়নি।

## 7. Test coverage সীমা

- Engine unit/edge tests: completed.
- Input bridge fixture test: completed.
- Existing output-center virtual runtime: completed.
- Browser live interaction: blocked/unverified.
- Autodesk desktop/Viewer open: unverified.
- Real project field capture with actual project data: user deployment-এ যাচাই বাকি।

Virtual runtime test-এর DOM-এ পূর্ণ HTML form controls নেই; তাই ওই test-এর generated ZIP-এ input CSV empty ছিল। Input bridge fixture test আলাদা করে 15টি field capture এবং 9টি companion artifact generation প্রমাণ করেছে। দুটি test result একসঙ্গে পড়তে হবে; একটি দিয়ে অন্যটির ঘাটতি ঢেকে দেওয়া যাবে না।

## 8. Release gate recommendation

প্রথম live deployment-এ একটি non-critical sample project দিয়ে test করো: entered project fields, source evidence, floor count, units, revision, DXF open, text visibility, sheet index, levels CSV এবং output gap register মিলিয়ে নাও। Qualified structural/geotechnical/MEP professionals-এর অনুমোদন ছাড়া construction work issue করবে না।
