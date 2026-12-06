# v142 Rollback

1. Deploy করার আগের backup থেকে `advanced-workbench.js`, `index.html`, `sw.js` ফিরিয়ে দিন।
2. GitHub Pages redeploy করুন।
3. Browser-এ `Ctrl + Shift + R` দিন; প্রয়োজন হলে TerraVex tab বন্ধ করে আবার খুলুন।
4. v142 package-এর অন্য কোনো runtime file root-এ যোগ করা হয়নি; পুরোনো feature modules delete করার প্রয়োজন নেই।

Rollback করলে v142-এর unified coordinate/CAD fixes আর সক্রিয় থাকবে না; আগের v141 implementation ফিরবে।
