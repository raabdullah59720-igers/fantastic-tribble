# v154 QA রিপোর্ট (বাংলা)

## পরীক্ষার ফল

| পরীক্ষা | ফলাফল |
|---|---:|
| `advanced-workbench.js` syntax | PASS |
| `live-output-centre-v154.js` syntax | PASS |
| `sw.js` syntax | PASS |
| Native WebGL simulated 60 Hz schedule | PASS · 59 presented frames / ~60 estimated FPS |
| Native WebGL simulated 75 Hz schedule | PASS · ~61.2 estimated FPS |
| Native WebGL simulated 120 Hz schedule | PASS · ~60 estimated FPS |
| 2.5D fallback simulated 60 Hz schedule | PASS |
| Stall recovery | PASS · no catch-up burst |
| v154 panel integration checks | PASS · 16/16 |
| ZIP integrity | PASS |

## Panel integration যাচাই

- পুরোনো aside shell সরিয়ে নতুন section shell বসানো হয়েছে।
- সব গুরুত্বপূর্ণ legacy integration ID ঠিক একবার করে আছে।
- 16 visual mode, 3D stage, fallback canvas, 2D plan, exports ও composition workflow আছে।
- নতুন controller দ্বিতীয় WebGL renderer বা দ্বিতীয় RAF animation loop তৈরি করে না।
- resize event coalesce করে existing renderer API-তে পাঠায়।
- service-worker cache v154 এবং নতুন CSS/JS asset অন্তর্ভুক্ত।

## সতর্কতা

এই ফল simulated test ও source-level integration test থেকে এসেছে। বাস্তব GPU/browser-এ 60 FPS guarantee বা visual acceptance sign-off নয়। Deployment-এর পরে ব্যবহারকারীর ডিভাইসে পরীক্ষা করতে হবে।
