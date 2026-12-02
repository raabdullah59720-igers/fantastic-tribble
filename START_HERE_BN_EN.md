# TERRAVEX v102.1 — Accuracy & Cross-Validation Upgrade

**Patch-only overlay for an already-installed TerraVex v102.0 Multi-Hazard Earth Intelligence panel.** This is not a standalone website and it is not a full-app replacement.

## বাংলা — কী উন্নতি হয়েছে

- **USGS + EMSC earthquake catalogue cross-check:** ২৪ ঘণ্টার regional EMSC feed এনে USGS event-এর সঙ্গে origin time (≤৯০ সেকেন্ড) এবং epicentre distance (≤৭৫ কিমি) দিয়ে মিলিয়ে দেখা হয়। Magnitude disagreement >১.০ হলে `REVIEW_DISAGREEMENT` দেখায়। এটি catalogue agreement, independent sensor confirmation বা probability score নয়; দুই catalogue একই contributing station data ব্যবহার করতে পারে।
- **USGS solution metadata:** `NST / GAP / RMS` এবং event quality metadata পাওয়া গেলে table-এ দেখায়। মান না থাকলে `—`; কৃত্রিম grade বা confidence percentage বানানো হয় না।
- **SeedLink MiniSEED-2 record QC:** header থেকে network/station/channel, UTC time correction, sample count, sample rate, data offset এবং Blockette 1000 record-length metadata যাচাই করে। D/R/Q/M quality indicator-কে বৈধ MiniSEED-2 data publication type হিসেবে আলাদা label-এ দেখায়; quality indicator Q বা M হওয়াকে একা error ধরা হয় না। Header-এর data-quality flags (যেমন missing/padded data, telemetry sync error, questionable time tag) এবং station mismatch, malformed header, impossible time, record-length mismatch review flag হয়. MiniSEED waveform sample bytes decode করা হয় না; PGA/PGV বা seismogram তৈরি হয় না। MiniSEED-3-ও এই module-এ decode করা হয় না।
- **Sequence tracking:** একই station-এর আলাদা channel/stream আলাদা করে sequence monitoring হয়। Sequence jump মানেই packet loss—এমন সিদ্ধান্ত দেওয়া হয় না; protocol specification নিজেই সতর্ক করে যে sequence gap দিয়ে missing data নিশ্চিত হয় না।
- **Tsunami false-alert reduction:** NOAA Atom entry-র warning/watch/advisory headline এখনও দেখা যায়, কিন্তু browser notification কেবল ৬০ মিনিটের মধ্যে নতুন message এবং title/summary-তে Bangladesh/Bay of Bengal/Andaman/Nicobar/Myanmar/Cox's Bazar/Chattogram-এর মতো regional text match থাকলেই তৈরি হয়। এটিও area verification নয়, national warning নয়। পুরোনো feed item active warning প্রমাণ করে না।
- **FFWC water-level stage classifier:** station name, observed level, official danger level (একই station/datum/metre) এবং observation time manually input করলে Normal/Warning/Flood/Severe band দেখায়। ছয় ঘণ্টার বেশি পুরোনো বা future-dated input stale/invalid হয়। এটি manual cross-check; live FFWC API integration নয় এবং কোনো automatic evacuation alert পাঠায় না।
- **False-alert controls:** প্রথম catalogue load-এ কেবল সর্বশেষ ৫ মিনিটের নতুন qualifying earthquake item notification পেতে পারে; পরবর্তী refresh-এ ১৫ মিনিট। পুরোনো feed items notification burst ঘটাবে না।

## Install (Windows PowerShell)

1. এই ZIP extract করো।
2. Extracted files তোমার **existing TerraVex repository root**-এ copy করো; matching patch files overwrite করো। অন্য কোনো app file delete করো না।
3. Repository root-এ PowerShell খুলে চালাও:

```powershell
powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v102.1.ps1 -Root ".\"
```

4. `index.html` এবং তিনটি runtime asset GitHub-এ commit/push করো। GitHub Pages deployment সম্পন্ন হলে Chrome/Edge-এ `Ctrl + Shift + R` দাও।
5. Launcher: **EARTH INTELLIGENCE → Multi-Hazard Monitor**.

### Rollback

```powershell
powershell -ExecutionPolicy Bypass -File .\Install-TerraVex-v102.1.ps1 -Root ".\" -Rollback
```

Installer প্রথমে নিশ্চিত করে যে v102 baseline-এর তিনটি asset link ও files আছে। না থাকলে কোনো পরিবর্তন না করে থেমে যাবে। Backup repository root-এর বাইরে `..\\.terravax-v1021-local-backup` folder-এ থাকে। Rollback `index.html` এবং তিনটি overwritten v102 runtime asset pre-v102.1 অবস্থায় ফিরিয়ে দেয়।

## English — Scope and restrictions

This additive patch replaces only the three existing v102 runtime assets (`terravex-multi-hazard-core-v102.js`, `terravex-multi-hazard-earth-intelligence-v102.js`, `terravex-multi-hazard-earth-intelligence-v102.css`) and updates their cache query strings in `index.html`. It does not edit `sw.js`, other TerraVex panels, v90–v101 modules, credentials, or project data.

The monitor remains decision-support software. It does not predict earthquakes, decode calibrated waveform samples, compute PGA/PGV, directly ingest INCOIS/BMD internal telemetry, connect to FFWC's registered API, or issue guaranteed emergency broadcasts. Always use current official BMD, DDM, FFWC/BWDB and INCOIS instructions.

## Local validation

Run every test after extraction:

```powershell
node --check .\terravex-multi-hazard-core-v102.js
node --check .\terravex-multi-hazard-earth-intelligence-v102.js
Get-ChildItem .\tests\*.test.cjs | ForEach-Object { node $_.FullName }
```

The seven Node.js test scripts include core logic, catalogue reconciliation, MiniSEED-2 header/time-correction/flag checks, FFWC threshold bands, mock-DOM mount, panel markup, runtime provenance guards, and installer static safety checks.
