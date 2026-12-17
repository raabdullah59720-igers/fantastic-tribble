/* TERRAVEX APEX v165 production deployment guard. Additive, non-blocking diagnostics. */
(function (root) {
  'use strict';
  const VERSION = '165.0.0';
  const ASSETS = ['index.html', 'manifest.webmanifest', 'sw.js', 'engineering-output-zip-worker-v138.js', 'engineering-output-command-center-v143.js'];
  function appBase() { return new URL('./', document.baseURI); }
  function withinRoot(url, base) {
    return url.origin === base.origin && url.pathname.startsWith(base.pathname);
  }
  function checkPaths() {
    try {
      const base = appBase();
      const urls = Object.fromEntries(ASSETS.map(name => [name, new URL(name, base).href]));
      const valid = Object.values(urls).every(value => withinRoot(new URL(value), base));
      const manifestUrl = new URL('manifest.webmanifest', base);
      const swUrl = new URL('sw.js', base);
      return {
        ok: valid,
        version: VERSION,
        appPath: base.pathname,
        origin: base.origin,
        urls,
        message: valid ? 'Application, manifest, service worker and ZIP worker resolve within the current repository subpath.' : 'One or more deployment assets resolve outside the current application root.',
        expectedServiceWorkerScope: base.href,
        manifestUrl: manifestUrl.href,
        serviceWorkerUrl: swUrl.href
      };
    } catch (error) {
      return { ok: false, version: VERSION, message: String(error && error.message || error) };
    }
  }
  async function verifyResources() {
    const paths = checkPaths();
    if (!paths.ok) return { ok: false, paths, resources: [], errors: [paths.message] };
    const base = appBase();
    const resources = [];
    const errors = [];
    await Promise.all(ASSETS.map(async name => {
      const url = new URL(name, base);
      try {
        const response = await fetch(url.href, { method: 'GET', cache: 'no-store', credentials: 'same-origin' });
        const item = { name, status: response.status, ok: response.ok, url: response.url || url.href };
        if (!response.ok || !withinRoot(new URL(item.url), base)) errors.push(name + ': HTTP ' + response.status + ' or escaped application root.');
        if (name === 'manifest.webmanifest' && response.ok) {
          const manifest = await response.json();
          const start = new URL(manifest.start_url || './', url);
          const scope = new URL(manifest.scope || './', url);
          item.manifestStartUrl = start.href;
          item.manifestScope = scope.href;
          item.manifestWithinRoot = withinRoot(start, base) && withinRoot(scope, base);
          if (!item.manifestWithinRoot) errors.push('manifest.webmanifest: start_url or scope escapes the repository subpath.');
        } else if (response.ok) {
          await response.arrayBuffer();
        }
        resources.push(item);
      } catch (error) {
        errors.push(name + ': ' + String(error && error.message || error));
        resources.push({ name, ok: false, error: String(error && error.message || error) });
      }
    }));
    return { ok: errors.length === 0, version: VERSION, paths, resources, errors };
  }
  async function verifyServiceWorkerRegistration() {
    if (!('serviceWorker' in navigator)) return { ok: false, reason: 'Service Worker API is unavailable.' };
    const paths = checkPaths();
    if (!paths.ok) return { ok: false, reason: paths.message };
    const registration = await navigator.serviceWorker.getRegistration(paths.expectedServiceWorkerScope);
    if (!registration) return { ok: false, reason: 'No service worker registration exists for this repository subpath.', expectedScope: paths.expectedServiceWorkerScope };
    const actualScope = registration.scope;
    return { ok: actualScope === paths.expectedServiceWorkerScope, expectedScope: paths.expectedServiceWorkerScope, actualScope, state: registration.active && registration.active.state || registration.installing && registration.installing.state || registration.waiting && registration.waiting.state || 'none' };
  }
  const api = { version: VERSION, checkPaths, verifyResources, verifyServiceWorkerRegistration };
  root.TERRAVEX_PRODUCTION_DEPLOYMENT_GUARD_V165 = api;
  try { root.dispatchEvent(new CustomEvent('terravex:deployment-guard-ready', { detail: { version: VERSION, paths: checkPaths() } })); } catch (_) {}
})(window);
