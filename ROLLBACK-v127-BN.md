# TERRAVEX v127 rollback

1. Restore the pre-v127 `index.html` and `sw.js` from the GitHub commit/backup made immediately before installation.
2. Remove `terravex-advanced-engineering-design-basis-v127.js` and `terravex-advanced-engineering-design-basis-v127.css` from the repository root.
3. Deploy the restored version and hard-refresh the app; the prior service-worker shell will be reinstalled.
4. Do **not** clear browser storage as part of rollback. v127 writes evidence references/analysis records through existing v125/v126 local stores and does not create a new IndexedDB database. Clearing storage may delete earlier project records.
5. v127-created evidence and benchmark comparison records remain in the existing local registries after code rollback. Export them before rollback if they are needed. Remove individual records only through a separately reviewed data-management workflow; do not delete the whole IndexedDB database.
