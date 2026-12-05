# TERRAVEX v131 Rollback

যদি v131 monitor synchronization সমস্যা তৈরি করে:

1. `index.html`-এ v131 script reference মুছে আগের v130 `index.html` ফিরিয়ে দাও।
2. `sw.js`-কে v130 version-এ ফিরিয়ে দাও (`terravex-apex-shell-v130-0-footprint-live3d-tessellation`)।
3. `footprint-live3d-selection-bridge-v131.js` delete করতে পারো; অন্য কোনো file delete করবে না।
4. Commit/push করে deployment সম্পন্ন হলে সব app tab বন্ধ করে reopen বা hard refresh করো।

Browser-local project/evidence data এই patch touch করে না। Rollback-এর জন্য IndexedDB বা localStorage clear করার দরকার নেই।
