# Rollback Guide — v143

## যদি v143 সমস্যা করে
1. আগে রাখা repository backup / previous commit-এ ফিরুন।
2. অন্তত `index.html` এবং `sw.js`-এর আগের copy restore করুন।
3. নতুন runtime files `engineering-output-command-center-v143.js` এবং `engineering-field-delivery-v143.css` সরান।
4. Browser hard refresh করুন। Service Worker নতুন cache নিতে না চাইলে app-এর জন্য browser DevTools → Application → Service Workers-এ পুরোনো registration unregister করে page reload করুন। Browser-এর local project data বা site storage clear করার দরকার নেই।

## v142 cumulative files সম্পর্কিত
এই v143 package-এর মধ্যে v142 cumulative files-ও আছে। যদি baseline (21) থেকে package install করে থাকেন এবং v142 files-ও rollback করতে চান, তাহলে v142-এর আগে রাখা backup থেকে restore করুন:
- `advanced-workbench.js`
- `footprint-geometry-library-v128.js`
- `footprint-design-studio-v134.js`
- `building-floor-coordination-v111.js`
- `architecture-form-studio.js`

এগুলো সরাসরি delete করবেন না; আগের version-এর files restore করুন।

Downloaded ZIP files and their extracted uniquely named folders are independent outputs. Rollback does not delete those generated packages.
