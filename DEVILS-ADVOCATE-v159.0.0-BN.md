# TERRAVEX v159.0.0 — Devil's Advocate Review (বাংলা)

## সম্ভাব্য failure point ও বর্তমান নিয়ন্ত্রণ

| ঝুঁকি | বর্তমান নিয়ন্ত্রণ | অবশিষ্ট ঝুঁকি |
|---|---|---|
| পুরোনো/stale floor model attach | Current Section 01 fingerprint matching | Live deployment-এ state timing/async refresh যাচাই বাকি |
| Empty/invalid site boundary থেকে ভুল set-out | Polygon validity + `plotGeometrySpecified` guard | Valid local polygon-ও survey control নয় |
| Stale rebar package attach | Current model signature + selected design ID check | Source package content-এর engineering adequacy আলাদা review-সাপেক্ষ |
| Stale structural report | Current model fingerprint, report status, finite nodes, non-demo guard | 2D frame model-এ modelling assumptions/solver limitations থাকতে পারে |
| Source specialist DXF malformed | Per-artifact validation and catch; failure becomes gap | Parser acceptance geometry semantics প্রমাণ করে না |
| 60 storey source limit | Requested vs returned floor count compare + partial status | >60 floors-এর missing geometry manually/another engine-এ লাগবে |
| DXF units ambiguity | AC1009 checks, accepted expected unit conventions | AutoCAD import settings/viewport/plot test actual desktop-এ বাকি |
| Site coordinate misinterpretation | Local XY label + explicit survey disclaimer | Field team যদি disclaimer উপেক্ষা করে, set-out misuse risk থাকে |
| MEP/foundation/structural false confidence | Missing details register; no guessed engineering values | Users may still misread an information register as detailed design |
| SW cache old script | v159 cache name + required-shell entry | Hosting/CDN and service-worker activation must be checked after deploy |

## Devil's Advocate verdict

এই patch field execution-এর জন্য source-linked CAD references এবং information completeness বাড়ায়, কিন্তু “সব ধরনের খুঁটিনাটি construction drawing auto-generate” করে না। Source app-এ যে design module নেই বা verified engineering calculation নেই, patch সেটি উদ্ভাবন করে না। বাস্তবে full construction deliverable পেতে architecture/structure/geotech/MEP/fire/survey/temporary works-এর approved source models ও signed calculations integrate করতে হবে।

## Release gate

- v158.1.0 dependency present.
- Patch deployment + hard refresh.
- Actual project input package generated.
- Completeness report gap closure review.
- AutoCAD desktop sample open, units, extents, text, layer and PDF plot verified.
- Survey and all responsible discipline engineers approve controlled revision.

এই gate সম্পন্ন না হওয়া পর্যন্ত package-কে concept / coordination / preliminary field reference হিসেবে ধরতে হবে; IFC নয়।
