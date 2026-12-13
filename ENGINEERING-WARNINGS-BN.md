# Engineering & Safety Warnings — v184

1. v184 output is schematic spatial planning. এটি architect-approved design, statutory submission, permit drawing বা construction document নয়।
2. Required adjacency মানে শুধু দুই Room polygon-এর shared geometric boundary. এটি door, access route বা fire exit প্রমাণ করে না।
3. Door connectivity graph তৈরি করতে explicit `DOOR` opening, matching `wallId`, wall geometry এবং room boundary দরকার। তারপরও ফলাফলটি geometric connectivity only; accessibility/egress compliance নয়।
4. Corridor width check হলো rectangular room-এর ছোট plan dimension-এর ওপর user-configured threshold; code-based clear width, occupancy বা egress check নয়।
5. Optimizer কেবল axis-aligned rectangular footprint এবং rectangular room packing সমর্থন করে। Irregular/curved geometry হলে manual v172 authoring/DXF input workflow ব্যবহার করুন; optimizer unsupported বলে HOLD করবে।
6. v184 automatically door/window/exit/fire compartment বানায় না। No source means no invented construction detail.
7. DXF AC1015/R2000 model-space, millimetre unit. 3D `3DFACE` mesh closed solid নয়।
8. QA test pass software logic ও synthetic fixtures যাচাই করে; real project suitability বা 90%+ overall Engineering Accuracy প্রমাণ করে না।
9. GitHub Pages live interaction, Chrome/WebGL runtime এবং AutoCAD Desktop open/plot acceptance এই build environment-এ সম্পন্ন হয়নি।
10. বাস্তব project-এ ব্যবহারের আগে licensed/qualified architect ও relevant discipline engineers-এর independent review এবং applicable code verification প্রয়োজন।
