# TERRAVEX v159.1.0 — Stability Upgrade

এটি v159.0.0-এর উপর incremental patch। Existing workflow/panel না বদলে output generation race, ZIP path validation, DXF unit validation, stale revision guard ও optional artifact failure handling শক্ত করা হয়েছে।

**Install:** `PATCH/`-এর পাঁচটি file repository root-এ replace করুন। পুরোনো file delete/add করার নির্দেশ নেই। `v158.1.0` field construction sheets engine dependency অপরিবর্তিত রাখুন। Full installation sequence `INSTALL-UPGRADE-v159.1.0-BN.md`-এ আছে।

**QA:** 4 automated regression suites + 1 full package runtime harness; final runtime 54 archive entries, 20/20 DXF parser/unit checks passed. 45 project gaps were recorded. Hosted browser and AutoCAD desktop were not verified.

Engineering/IFC approval নয়; production deploy-এর পরে site-specific project output engineer review আবশ্যক।
