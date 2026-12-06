# TERRAVEX Engineering Panel Upgrade v145

এটি **patch-only upgrade**। পুরো application ZIP নয়। `PATCH/` ফোল্ডারে থাকা ৩টি ফাইল আপনার GitHub repository-এর বর্তমান `index.html` ও `sw.js` থাকা একই root directory-তে কপি করে পুরোনো একই নামের ফাইল replace করুন। অন্য কোনো পুরোনো ফাইল delete বা rename করবেন না।

## Upload steps

1. এই ZIP extract করুন।
2. Extract করা ফোল্ডারের `PATCH/` খুলুন।
3. `advanced-workbench.js`, `index.html`, `sw.js` তিনটি ফাইল repository root-এ upload করে একই নামের ফাইল replace করুন। `PATCH/` নামে nested folder হিসেবে upload করবেন না।
4. GitHub-এ changes commit করুন এবং Pages deployment complete হলে আপনার স্বাভাবিক HTTPS app URL খুলুন।
5. App load হওয়ার পর browser-এ একবার hard refresh দিন। এরপর PWA / cached app shell অংশের **Refresh cached app shell** action চালান এবং status পরীক্ষা করুন।

## কী পরিবর্তন হয়েছে

- PWA health check আর পুরোনো v118 cache name hard-code করে খুঁজবে না। এটি deployed `sw.js` থেকে `REQUIRED_SHELL` ও `OPTIONAL_ASSETS` পড়ে current TERRAVEX cache যাচাই করবে। GitHub Pages project subpath-ও URL path resolution-এ বিবেচিত হবে।
- Required cache file না থাকলে missing file-এর নাম দেখাবে। Optional enhancement module অনুপস্থিত থাকলে PWA install ব্যর্থ না করে warning দেখাবে।
- Engineering Reset-এর পর geometry label, secondary-dimension control state এবং layout description পুনরায় synchronise হবে।
- App release marker, workbench CSS/JS cache-busting version এবং service-worker cache v145-এ উন্নীত করা হয়েছে।

**গুরুত্বপূর্ণ:** GitHub Pages-এর live deployment এই environment থেকে যাচাই করা হয়নি। এই patch-এর source/runtime tests pass করলেও আপনার repository-তে সফল deploy হয়েছে বলে দাবি করা হচ্ছে না।
