# TERRAVEX APEX v72 — Legal & Privacy Center QA Report

**Baseline:** v71 cumulative Engineering Solver Core release  
**Upgrade:** v72 Legal & Privacy Center  
**QA date:** 29 November 2026  
**Release type:** Additive static-app upgrade patch

## Summary

The release adds a Legal & Privacy Center to the sidebar and footer, six policy/notice documents plus a pre-publication checklist, an optional browser-local acknowledgement marker, print support, and service-worker caching for the new assets and documents.

## Source-diff audit

- Existing runtime files changed: `index.html`, `app.js`, `advanced-workbench.js`, `sw.js` (4 files).
- Existing regression-test cache expectations updated: `test-earth-traffic-monitor.cjs`, `test-engineering-layout-intelligence.cjs`, `test-pwa-omnibox.cjs` (3 files).
- New runtime files: `legal-center.css`, `legal-center.js` (2 files).
- New legal documents: 7 files under `LEGAL/`.
- Additional legal interaction test and metadata/docs are included.
- Existing files deleted: **0**.
- Existing `LICENSE` (Apache License 2.0) changed: **No**. The Legal Center does not override or narrow Apache-2.0 rights for covered source code.
- Existing Engineering Studio, Project Workspace, Solver Core and other feature logic files were not otherwise changed by this patch.

## Automated checks

| Check | Result |
|---|---:|
| JavaScript + CommonJS syntax | 45 files passed; 0 errors |
| CSS parser | 26 files; 0 parse errors |
| HTML IDs | 1,751 IDs; 0 duplicates |
| Local HTML asset references | 66 checked; 0 missing |
| Service-worker required assets | 73 checked; 0 missing |
| PWA setup/refresh legal asset lists | All 9 legal assets present in both lists |
| Existing regression suites | 11/11 passed |
| Legal Center interaction test | 4 assertions passed |
| Legal documents | 7/7 present |
| Print action wiring | PASS |
| ZIP CRC | PASS |

## Privacy facts reflected in the documents

The policy draft is grounded in the reviewed v71 source and labels its scope accordingly:

- Workspace uploads are held in page memory for the current browser session; the reviewed Workspace code does not send uploaded source-file bytes to a TERRAVEX-operated application server. Intake limits are 60 files per session, 120 MB per file and 400 MB total per session.
- File parsing is format-limited: the reviewed implementation handles selected ASCII DXF entities and an IFC STEP entity inventory; several other accepted formats may remain source evidence without full extraction.
- Solver Core stores up to 30 job summaries and the configured external solver base URL in browser `localStorage`.
- The optional device lock stores a salted PBKDF2-SHA-256 verifier and salt in browser storage, not the plaintext password; it is not server-side authentication.
- Geolocation is requested after user feature activation and browser permission; peer sharing requires a separate action.
- The v71 external solver connector requires an explicit consent checkbox and send action. The reviewed request includes selected JSON input, project name and job metadata; it does not attach Workspace source-file bytes.
- Service worker caches first-party app-shell assets; public feeds, map/imagery providers and CDNs receive normal browser requests.

## Devil's Advocate findings / publication blockers

1. The actual registered operator/copyright owner is not established by the reviewed app source. The documents use explicit placeholders instead of inventing a legal entity.
2. Registered address, monitored legal/privacy/copyright/security contact details, governing law, courts/venue, privacy request procedure, age rules and jurisdiction-specific notices must be completed by the operator and reviewed by qualified local counsel.
3. The repository's Apache-2.0 licence grants rights for covered code. The Terms expressly preserve those rights and do not impose conflicting proprietary restrictions on Apache-licensed source.
4. Third-party provider and CDN inventory can change by panel, fallback and deployment. The third-party notice requires the operator to keep provider, licence, privacy and attribution information current.
5. The local acknowledgement is browser-local only. It is not sent to a server, not identity-verified and not an electronic signature.
6. Adding accounts, analytics, advertising trackers, backend file upload, cloud storage, hosted solver jobs or new telemetry changes data flows and requires a privacy-policy review before activation.

## Not performed

- No live GitHub Pages deployment.
- No real-browser manual visual/interaction test on desktop or mobile.
- No legal opinion, privacy compliance audit, penetration test, hosting-provider logging audit or trademark clearance.
- No proof of legal enforceability; this is a structured draft package requiring operator details and jurisdiction-specific legal review.

## Release decision

**Source-level and automated checks: PASS.** Suitable as a technical Legal & Privacy Center upgrade patch for the reconstructed v71 repository. **Not a final legal compliance certification** until the publication checklist is completed and reviewed by qualified counsel.
