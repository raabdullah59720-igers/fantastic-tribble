# TERRAVEX APEX — V79 Live 3D Monitor QA Report

## Root-cause correction

V78-এর monitor render path Three.js CDN/library loading-এর ওপর নির্ভরশীল ছিল।
Loader failure হলে `#engThreeModelStage` hide করে 2D fallback canvas দেখানো হতো।
এতে monitor heading/status দেখা গেলেও native 3D viewport না-ও দেখা যেতে পারত।

V79-এ monitor-এর জন্য আলাদা bundled `terravex-live3d-runtime.js` যোগ করা হয়েছে।
এটি WebGL 1 API দিয়ে Section 01 geometry থেকে vertex mesh এবং linework তৈরি করে;
monitor-এর render-এর জন্য external Three.js/CDN প্রয়োজন নেই।

## Automated verification

| Check | Result |
|---|---:|
| Runtime mock tests | 30 / 30 PASS |
| Source integration tests | 20 / 20 PASS |
| JavaScript syntax checks | 3 / 3 PASS |
| CSS parser errors | 0 |
| HTML duplicate IDs | 0 |
| Runtime script ordering | PASS |
| Service Worker cache contains runtime | PASS |
| ZIP integrity | Confirmed separately after packaging |

Runtime mock tests cover Section 01 geometry, WebGL buffer/triangle/line draw calls,
HUD values, glass/solid/wire modes, orbit/zoom/reset controls, auto-rotation,
page pause/resume, selected staircase/frame/foundation/balcony overlays,
WebGL-unavailable fallback, context-loss fallback, shader-failure fallback and
invalid geometry handling.

Source integration tests cover original monitor/plan/dock IDs, Engineering Studio
navigation, render delegation, runtime script order, sticky desktop layout, compact
responsive layout, PWA cache requirements and preservation of existing 2D/export
controls.

## Not verified in this environment

A full GUI browser visual acceptance test on GitHub Pages was not completed. The
headless Chromium environment could not initialize its graphics/ANGLE/EGL stack.
Therefore the mock tests confirm that the WebGL runtime issues the expected drawing
calls, but they do not prove how the model will look on every physical GPU/browser.

After deployment, open DevTools Console and run:

```js
TERRAVEX_LIVE_3D_MONITOR.getStatus()
```

Expected normal state:

```js
{ engine: "native-webgl", rendered: true, ... }
```

A `2.5d-fallback` engine means WebGL initialization, shader compilation or context
availability failed on that device. The returned `error` field should be included
in the next bug report.

## Engineering scope

This is a conceptual building massing monitor, not BIM, FEM, code-checking,
structural design or construction-ready output. Catalogue overlays are schematic.
