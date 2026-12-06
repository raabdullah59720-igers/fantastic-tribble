# TERRAVEX v138 — Rollback Guide (বাংলা)

1. v138 install করার আগে রাখা backup-এর `index.html` ও `sw.js` repository root-এ ফিরিয়ে দিন।
2. নিচের তিনটি v138-only file মুছে দিন:
   - `engineering-output-command-center-v138.js`
   - `engineering-output-command-center-v138.css`
   - `engineering-output-zip-worker-v138.js`
3. v134, v135, v136 ও v137.1-এর কোনো file delete করবেন না; এগুলো v138-এর আগের installed feature।
4. Git commit/push করুন এবং Pages deploy শেষ হতে দিন।
5. Browser hard refresh করুন। পুরোনো service-worker cache থেকে গেলে DevTools → Application → Service Workers-এ পুরোনো worker unregister করে online reload করুন।

এই patch অন্য Engineering generator বা solver code replace করে না; rollback-এ v138 output panel ও packaging function সরিয়ে যাবে।
