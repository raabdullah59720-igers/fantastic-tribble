# TERRAVEX v135 Rollback

1. v135 install করার আগে নেওয়া `index.html` ও `sw.js` backup restore করো।
2. `field-construction-issue-v135.js` ও `field-construction-issue-v135.css` remove করো।
3. যদি repository-তে v134 আগে থেকে না থাকে, v134 runtime files-ও remove করো এবং v134-পূর্বে সংরক্ষিত index/sw restore করো।
4. Browser/PWA cache clear বা পুরোনো service worker unregister করে hard refresh করো।
5. `localStorage` key `terravex.field-construction.issue.v135` project control form data ধরে রাখে। Rollback-এর আগে প্রয়োজন হলে editable JSON export করো; key মুছলে এই browser-local form data হারাবে।

কোনো original engineering calculation module, catalog, model, BOQ/BBS বা project workspace file delete করার প্রয়োজন নেই।
