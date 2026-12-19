# TERRAVEX — WIFI-SENSE APEX v226.0.1

## এই upgrade কী যোগ করে

- Existing app-এর মধ্যে আলাদা **WIFI-SENSE APEX** sidebar panel mount করে।
- Optional, user-click-only browser location permission; coordinate browser session-এর memory-তেই থাকে এবং bridge-এ পাঠানো হয় না।
- Windows-এর আগে থেকে connected Wi-Fi-এর SSID, adapter, channel, signal এবং driver তথ্য অনুমতি অনুযায়ী local bridge দিয়ে দেখায়।
- Channel থেকে frequency কেবল নিরাপদে অনুমান করা গেলে দেখায়; 6 GHz ambiguity থাকলে frequency বানিয়ে দেখায় না।
- Compatible CSI collector থেকে real amplitude packet গ্রহণ, trace, quiet-baseline capture, signal-variation index এবং session CSV export।
- Local bridge loopback address-এ bind হয় এবং pairing key ছাড়া status/CSI endpoint ব্যবহার করতে দেয় না।

## যা এই upgrade নিজে করতে পারে না

Wi-Fi password, GPS location বা router-এর frequency একা CSI সরবরাহ করে না। Windows `netsh` diagnostics শুধু connected WLAN-এর metadata দেয়। Human activity-র সম্ভাব্য signal-change পর্যবেক্ষণ করতে compatible Wi-Fi chipset/driver/firmware এবং আলাদা CSI collector প্রয়োজন। Universal CSI extractor এই ZIP-এ আছে বলে দাবি করা হচ্ছে না।

এই version-এর classifier কেবল **RF signal variation** দেখায়। এটি মানুষ শনাক্তের প্রমাণ, পরিচয়, নির্দিষ্ট কাজ, নির্ভরযোগ্য room occupancy, video বা audio নয়। দরজা, পোষা প্রাণী, appliance, multipath ও interference একই ধরনের পরিবর্তন আনতে পারে।

## GitHub-এ ইনস্টল

1. আগে বর্তমান repository-এর backup/commit তৈরি করো।
2. ZIP extract করো। `QA/preflight-v226.cjs` চালিয়ে source repository path দাও:

   `node QA/preflight-v226.cjs "C:\\path\\to\\fantastic-tribble-main"`

   এটি এই upload-করা source-এর `index.html` ও `app.js` baseline hash মিলিয়ে দেখে। PASS না এলে patch প্রয়োগ করো না।
3. ZIP-এর `index.html` দিয়ে repository root-এর `index.html` replace করো। এটি baseline index-এর একটি additive copy; শুধু `wifi-sense-apex-v226.js` loader যোগ হয়েছে।
4. এই চারটি file repository root-এ copy করো:
   - `wifi-sense-apex-v226.js`
   - `wifi-sense-apex-v226.css`
   - `terravex-wifi-sense-bridge-v2.py`
   - `RUN-WIFI-SENSE-APEX.bat`
5. GitHub-এ commit/push করো এবং app refresh করো। Sidebar-এ **WIFI-SENSE APEX** দেখা যাবে।

## Windows-এ ব্যবহার

1. Windows laptop-এ আগে যে Wi-Fi network ব্যবহার করতে চাও, সেটিতে Windows-এর স্বাভাবিক Wi-Fi menu দিয়ে connect করো। App কখনো Wi-Fi password চাইবে না।
2. অতিরিক্ত Python package ছাড়াই Python 3 (standard library) ইনস্টল থাকলে repository folder থেকে `RUN-WIFI-SENSE-APEX.bat` চালাও। Console-এ `LOCAL BRIDGE PAIRING KEY` দেখাবে।
3. TerraVex panel খুলে সেই pairing key paste করো। এটি local bridge access key, Wi-Fi password নয়।
4. `Check bridge & Wi-Fi` চাপো। Current SSID/channel/signal পাওয়া গেলে panel তা দেখাবে। Location চাইলে আলাদাভাবে `Share location once` চাপো; sensing-এর জন্য location আবশ্যক নয়।
5. Room/zone label লেখো, authorised/informed-use checkbox নিজে tick করো, তারপর `Start local monitoring` চাপো।
6. Real CSI packets না এলে panel-এ `NO CSI SOURCE` থাকবে। তখন `Set quiet baseline` চালানো যাবে না। Compatible collector подключিত হয়ে 30টি real packet এলে তবেই baseline capture সম্পন্ন হবে।

## CSI collector contract

Collector-কে local bridge-এ POST করতে হবে:

- URL: `http://127.0.0.1:8766/api/csi`
- Header: `Content-Type: application/json`
- Header: `X-Bridge-Token: <console-এ দেখানো pairing key>`
- JSON: `{"source":"adapter/collector name","timestamp":<unix epoch milliseconds>,"amplitude":[0.92,1.03,0.98,1.11]}`

`amplitude`-এ প্রতি packet-এর 4–512টি finite numeric subcarrier-amplitude value দিতে হবে। এই contract একটি ingestion interface; এটি নিজে CSI সংগ্রহ করে না।

## Rollback

- `index.html`-কে আগের commit/backup version দিয়ে restore করো।
- `wifi-sense-apex-v226.js`, `wifi-sense-apex-v226.css`, `terravex-wifi-sense-bridge-v2.py`, `RUN-WIFI-SENSE-APEX.bat` delete করো।
- App-এর অন্য কোনো panel/file পরিবর্তন বা delete করার প্রয়োজন নেই।

## Privacy / safety

শুধু নিজের বা স্পষ্ট অনুমোদিত sensing area-তে, occupants-কে জানিয়ে এবং তাদের consent নিয়ে চালাও। এই panel identity/individual movement path তৈরি করে না। Location data local session ছাড়া কোথাও পাঠানো হয় না। CSV export শুধু user action-এ locally তৈরি হয়।
