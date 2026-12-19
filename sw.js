/* TERRAVEX v194.0.0 · Stable v192 restoration and stale-shell recovery. */
const CACHE_NAME = 'terravex-apex-shell-v212-0-0-stable-v192-dxf-download-recovery-v194';
const SCOPE_URL = self.registration.scope;
const REQUIRED_SHELL = [
  "./index.html",
  "./engineering-dxf-detail-completeness-v186.js",
  "./terravex-global-engineering-knowledge-registry-v200.js",
  "./terravex-global-engineering-knowledge-v200.js",
  "./terravex-global-engineering-knowledge-v200.json",
  "./terravex-global-engineering-knowledge-v200.css",
  "./GEKDIS-USER-LICENSED-RULE-PACK-TEMPLATE-v200.json",
  "./terravex-engineering-intelligence-output-v130.js",
  "./terravex-engineering-intelligence-output-v130.css",
  "./feasibility-studio-workflow-v1.css",
  "./feasibility-studio-workflow-v1.js",
  "./styles.css",
  "./app.js",
  "./external-library-loader.js",
  "./external-library-loader.css",
  "./earth-systems-upgrade.css",
  "./earth-systems-upgrade.js",
  "./bangladesh-observatory.css",
  "./bangladesh-observatory.js",
  "./geolocation-live.css",
  "./geolocation-live.js",
  "./lightning-nowcast-lab.css",
  "./lightning-nowcast-lab.js",
  "./thunderstorm-energy-lab.html",
  "./thunderstorm-energy-lab.css",
  "./thunderstorm-energy-lab.js",
  "./reference-demonstrator.webp",
  "./magnetic-coils.webp",
  "./device-cutaway.webp",
  "./thunderstorm-hero.webp",
  "./advanced-workbench.css",
  "./footprint-render-geometry-v130.js",
  "./footprint-engineering-analysis-v133.js",
  "./footprint-engineering-analysis-v133.css",
  "./footprint-design-studio-v134.js",
  "./field-construction-issue-v135.css",
  "./field-construction-issue-v135.js",
  "./footprint-concept-integration-v137.js",
  "./engineering-output-command-center-v138.js",
  "./engineering-output-command-center-v143.js",
  "./terravex-production-deployment-guard-v165.js",
  "./engineering-field-delivery-v143.css",
  "./engineering-output-command-center-v138.css",
  "./engineering-output-zip-worker-v138.js",
  "./footprint-design-studio-v134.css",
  "./advanced-workbench.js",
  "./live-output-centre-v154.css",
  "./selected-design-persistent-output-v161.js",
  "./selected-design-persistent-output-v161.css",
  "./live-output-centre-v154.js",
  "./live3d-interior-room-geometry-v129.js",
  "./footprint-live3d-selection-bridge-v131.js",
  "./footprint-live3d-shape-visual-repair-v132.js",
  "./live3d-interior-room-geometry-v129.css",
  "./footprint-geometry-library-v128.js",
  "./live3d-visual-style-studio-v114.js",
  "./live3d-visual-style-studio-v114.css",
  "./live3d-cursor-selection-v115.js",
  "./live3d-cursor-selection-v115.css",
  "./live3d-model-output-accuracy-v116.js",
  "./live3d-model-output-accuracy-v116.css",
  "./live3d-output-fidelity-v148.js",
  "./live3d-output-fidelity-v148.css",
  "./engineering-field-construction-sheets-v158.js",
  "./field-execution-detail-engine-v159.js",
  "./engineering-live-model-sync-v160.js",
  "./terravex-apex-geospatial-v161.js",
  "./terravex-apex-geospatial-v161.css",
  "./field-design-input-bridge-v149.js",
  "./field-design-input-bridge-v149.css",
  "./terravex-final-release-assurance-v117.js",
  "./terravex-final-release-assurance-v117.css",
  "./site-plotting-animation-studio-v120.js",
  "./terravex-apex-construction-platform-v121.js",
  "./terravex-apex-construction-platform-v121.css",
  "./site-plotting-animation-studio-v120.css",
  "./site-plotting-animation-studio-v124.css",
  "./site-plotting-animation-studio-v119-webgl.js",
  "./site-plotting-animation-studio-v119.css",
  "./site-plotting-animation-studio-v118.css",
  "./terravex-final-release-policy-v117.json",
  "./building-floor-coordination-v110.css",
  "./building-floor-coordination-v110.js",
  "./building-floor-coordination-v111.css",
  "./building-floor-coordination-v111.js",
  "./engineering-intelligence-verification-core-v112.js",
  "./engineering-intelligence-verification-core-v112.css",
  "./terravex-universal-engineering-core-v125.js",
  "./terravex-universal-engineering-core-v125.css",
  "./engineering-source-registry-v125.json",
  "./terravex-project-engineering-evidence-v126.js",
  "./terravex-project-engineering-evidence-v126.css",
  "./terravex-advanced-engineering-design-basis-v127.js",
  "./terravex-advanced-engineering-design-basis-v127.css",
  "./engineering-evidence-schema-v126.json",
  "./engineering-knowledge-registry-v112.json",
  "./engineering-computational-design-accuracy-core-v113.js",
  "./engineering-computational-design-accuracy-core-v113.css",
  "./engineering-structural-analysis-engine-v92.js",
  "./engineering-structural-analysis-engine-v92.css",
  "./engineering-material-section-intelligence-v96.js",
  "./engineering-material-section-intelligence-v96.css",
  "./engineering-steel-design-verification-v97.js",
  "./engineering-steel-design-verification-v97.css",
  "./engineering-rcc-design-verification-v98.js",
  "./engineering-rcc-design-verification-v98.css",
  "./engineering-unified-civil-structural-intelligence-v100.js",
  "./engineering-unified-civil-structural-intelligence-v100.css",
  "./reinforcement-detail-studio.css",
  "./reinforcement-detail-studio.js",
  "./engineering-project-workspace.css",
  "./engineering-project-workspace.js",
  "./engineering-analysis-verification-center-v162.js",
  "./engineering-analysis-verification-center-v162.css",
  "./engineering-analysis-verification-center-v163.js",
  "./engineering-analysis-verification-center-v163.css",
  "./engineering-load-combination-envelope-v164.js",
  "./engineering-load-combination-envelope-v164.css",
  "./engineering-detail-drawing-pack-v165.js",
  "./engineering-unified-cad-detailing-v169.css",
  "./engineering-unified-cad-detailing-v169.js",
  "./engineering-discipline-detailing-v170.js",
  "./engineering-cad-master-engine-v171.js",
  "./engineering-architectural-geometry-master-v172.js",
  "./engineering-architectural-geometry-master-v172.css",
  "./engineering-unified-design-development-v183.js",
  "./engineering-unified-design-development-v183.css",
  "./engineering-intelligent-room-layout-v184.js",
  "./engineering-intelligent-room-layout-v184.css",
  "./engineering-construction-detail-coordination-v185.js",
  "./engineering-structural-construction-details-v188.js",
  "./engineering-structural-cad-studio-v189.js",
  "./engineering-structural-cad-studio-v189.css",
  "./engineering-architectural-cad-studio-v190.js",
  "./engineering-architectural-cad-studio-v190.css",
  "./engineering-dxf-auto-intake-v192.js",
  "./engineering-dxf-auto-intake-v192.css",
  "./engineering-stability-recovery-v194.js",
  "./engineering-stability-recovery-v194.css",
  "./engineering-construction-detail-coordination-v185.css",
  "./engineering-detail-drawing-pack-v165.css",
  "./engineering-ai-workbench.css",
  "./engineering-ai-workbench.js",
  "./engineering-cad-geometry-engine.css",
  "./engineering-cad-geometry-engine.js",
  "./engineering-project-component-studio.css",
  "./engineering-project-component-studio.js",
  "./engineering-intelligence-framework.css",
  "./engineering-intelligence-framework.js",
  "./tabges-building-engine.css",
  "./tabges-building-engine.js",
  "./tabges-advanced-workbench.css",
  "./tabges-advanced-workbench.js",

  "./engineering-discipline-monitors.css",
  "./engineering-discipline-monitors.js",
  "./engineering-solver-core.js",
  "./engineering-solver-worker.js",
  "./engineering-accuracy-verification.js",
  "./engineering-automation-orchestrator.css",
  "./engineering-automation-orchestrator.js",
  "./legal-center.css",
  "./legal-center.js",
  "./engineering-depth-system.css",
  "./architecture-form-studio.css",
  "./engineering-depth-system.js",
  "./site-assessment-report.css",
  "./site-assessment-report.js",
  "./architecture-form-studio.js",
  "./pile-foundation-drawing-v106.js",
  "./pile-foundation-catalog-v107.js",
  "./pile-site-intelligence-v108.js",
  "./pile-site-intelligence-v108.css",
  "./engineering-foundation-geotechnical-v99.js",
  "./engineering-foundation-geotechnical-v99.css",
  "./geotechnical-intelligence-core-v109.js",
  "./geotechnical-intelligence-core-v109.css",
  "./geotechnical-knowledge-base-v109.json",
  "./TERRAVEX-GEOTECHNICAL-PROJECT-TEMPLATE-v109.json",
  "./hazard-intelligence.css",
  "./hazard-intelligence.js",
  "./satellite-pass-tracker.css",
  "./satellite-pass-tracker.js",
  "./bangladesh-satellite-intel.js",
  "./secure-satellite-vpn.css",
  "./secure-satellite-vpn.js",
  "./vpn-control.css",
  "./vpn-control.js",
  "./connectivity-lab.css",
  "./connectivity-lab.js",
  "./rf-interference-intelligence.css",
  "./rf-interference-intelligence.js",
  "./space-environment.css",
  "./space-environment.js",
  "./space-comms-relay.css",
  "./space-comms-relay.js",
  "./earth-traffic-monitor.css",
  "./earth-traffic-monitor.js",
  "./btcl-signal-hub.css",
  "./btcl-signal-hub.js",
  "./mobile-network-monitor.css",
  "./mobile-network-monitor.js",
  "./atmospheric-watch.css",
  "./atmospheric-watch.js",
  "./manifest.webmanifest",
  "./pwa-install.js",
  "./password-lock.js",
  "./password-lock.css",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png"
];
const OPTIONAL_ASSETS = [
  "./design-output-fidelity-v136.js",
  "./design-output-fidelity-v136.css",
  "./storm-to-fusion-research-chamber-v168.js",
  "./storm-to-fusion-research-chamber-v168.css",
  "./sw.js",
  "./LEGAL/TERMS-OF-USE.md",
  "./LEGAL/PRIVACY-POLICY.md",
  "./LEGAL/COPYRIGHT-AND-IP-NOTICE.md",
  "./LEGAL/ACCEPTABLE-USE-POLICY.md",
  "./LEGAL/ENGINEERING-AND-DATA-DISCLAIMER.md",
  "./LEGAL/THIRD-PARTY-SERVICES-AND-ATTRIBUTIONS.md",
  "./LEGAL/PRE-PUBLICATION-LEGAL-CHECKLIST.md"
];

async function cacheRequiredAsset(cache, relativePath) {
  const url = new URL(relativePath, SCOPE_URL);
  const response = await fetch(new Request(url.href, { cache: 'reload' }));
  if (!response.ok) throw new Error('Required app asset unavailable (' + response.status + '): ' + relativePath);
  await cache.put(url.href, response.clone());
}

async function cacheOptionalAsset(cache, relativePath) {
  try {
    const url = new URL(relativePath, SCOPE_URL);
    const response = await fetch(new Request(url.href, { cache: 'reload' }));
    if (response.ok) await cache.put(url.href, response.clone());
  } catch (_) { /* Optional graphics must not prevent app installation. */ }
}

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'TVX_SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(REQUIRED_SHELL.map(path => cacheRequiredAsset(cache, path)));
    await Promise.all(OPTIONAL_ASSETS.map(path => cacheOptionalAsset(cache, path)));
    // Cache the root URL separately because browsers may navigate to it without index.html.
    await cacheOptionalAsset(cache, './');
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('terravex-apex-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Never cache public feeds as if they were live.

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      } catch (_) {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request, { ignoreSearch: true })
          || await cache.match(new URL('./index.html', SCOPE_URL).href, { ignoreSearch: true });
        if (cached) return cached;
        return new Response('<!doctype html><meta charset="utf-8"><title>TERRAVEX offline</title><h1>TERRAVEX APEX</h1><p>The app shell has not been cached yet. Open the app once while online, then retry.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' }, status: 503 });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type !== 'opaque') {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (_) {
      return new Response('This TERRAVEX resource is not cached and the network is unavailable.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
