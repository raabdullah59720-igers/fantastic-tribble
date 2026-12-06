# Devil's Advocate Review — v142

## সবচেয়ে গুরুত্বপূর্ণ আপত্তি

একটি unified geometry pipeline মানে এই নয় যে design automatically buildable বা discipline-complete। v142 একটি coherent concept-stage project envelope ও CAD representation নিশ্চিত করার দিকে কাজ করেছে; এটি পূর্ণ BIM/structural design generator নয়।

## ঝুঁকি ও নিয়ন্ত্রণ

1. **Auto assumptions বনাম manual input:** checkbox বন্ধ থাকলে typology assumptions input dimension-কে replace করে। UI-তে manual mode স্পষ্টভাবে চালু না করলে user-এর প্রত্যাশা ও model আলাদা হতে পারে। v142 এই source basis model snapshot ও DXF note-এ বহন করে; ব্যবহারকারীকে manual checkbox চালু করতে হবে।
2. **Coverage ≠ setback/buildable polygon:** বর্তমান footprint coverage scale-based। অনিয়মিত জমিতে boundary offset, road widening, easement, fire access, local setbacks, height envelope বা legal parcel যাচাই হয় না।
3. **2D zones ≠ room plan:** zoning polygons, corridor, core ও void হলো schematic planning geometry; room-by-room walls, doors, windows, stair, lift, occupancy এবং egress design নয়।
4. **3D `3DFACE` ≠ solid/BIM:** 3D output AutoCAD-এ visible faceted surface massing; editing/analysis-এ ACIS solid, Revit family, BIM/IFC বা FEM হিসেবে ব্যবহার করা যাবে না।
5. **Catalogue names:** catalogue entry name/description থেকে unique detailed architecture স্বয়ংক্রিয়ভাবে অনুমান করা নিরাপদ নয়। v142 সেগুলোকে current project envelope-এ coordinate করে; missing design specifics invent করে না।
6. **CAD parsing vs desktop opening:** 90 generated DXF files independent parser/audit pass করেছে; প্রকৃত AutoCAD desktop version, graphics driver ও Autodesk import workflow এখানে চালানো হয়নি।
7. **4 GB RAM device:** file output uses ASCII DXF and modest polygon faces, but huge 100-storey / highly concave / many-component projects can still be heavy. No laptop-specific speed guarantee is made.

## Cumulative compatibility

এই package v139/v140/v141-এর প্রাসঙ্গিক সাতটি root-file পরিবর্তন একত্রে দেয়। v138 Output Command Center-এর তিনটি runtime asset baseline থেকেই থাকতে হবে; সেগুলো replace বা delete করা হচ্ছে না। v138 baseline asset missing থাকলে এই patch সেগুলো বানিয়ে দেবে না।

## Acceptance position

v142-এর acceptance হলো input/model/preview/CAD revision alignment এবং parser-valid drawing output. Construction issue, permit, tender, structural sign-off বা BIM delivery acceptance নয়।
