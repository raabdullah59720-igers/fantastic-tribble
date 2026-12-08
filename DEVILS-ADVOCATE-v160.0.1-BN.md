# Devil's Advocate Review — v160.0.1

## মূল failure mode

আগের bridge core registers, Field Sheet Engine এবং Field Execution add-ons একই all-or-nothing call-এ তৈরি করত। একটি downstream failure হলে valid field-sheet artifacts-ও caller-এর কাছে পৌঁছাত না। Output Command Center তখন combined DXF না পেয়ে package বন্ধ করত। পাশাপাশি missing dependency-র জন্য explicit recovery/status যথেষ্ট ছিল না।

## Mitigations

- Core, Sheet এবং Execution artifact builders আলাদা।
- Required Field Sheet output আলাদাভাবে validate হয়।
- Optional execution artifact failure আর Field Sheet output discard করে না।
- Missing dependency হলে controlled same-origin loader চেষ্টা করে।
- Preflight dependency readiness নিশ্চিত না হলে pass হয় না।
- Backward-compatible combined bridge API রাখা হয়েছে।

## Remaining risks

- Deployment-এ script file path/base path rewrite করা হলে auto-loader path resolve নাও করতে পারে; তখন status-এ নির্দিষ্ট load error দেখাবে।
- Browser/service-worker পুরোনো cache ধরে রাখলে hard reload বা cache refresh প্রয়োজন হতে পারে।
- AutoCAD desktop plotting/text appearance এই automated parser test দ্বারা প্রমাণিত নয়।
- Engineering Sheet output data completeness নির্ভর করে project input/source discipline engines-এর ওপর।
