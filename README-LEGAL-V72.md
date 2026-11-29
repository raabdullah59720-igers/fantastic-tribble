# TERRAVEX APEX v72 — Legal & Privacy Center

This additive release adds a Legal & Privacy Center to the sidebar and footer, with in-app summaries, downloadable policy documents, print support and an optional browser-local acknowledgement marker.

## Documents

See `LEGAL/` for the full editable drafts:

- `TERMS-OF-USE.md`
- `PRIVACY-POLICY.md`
- `COPYRIGHT-AND-IP-NOTICE.md`
- `ACCEPTABLE-USE-POLICY.md`
- `ENGINEERING-AND-DATA-DISCLAIMER.md`
- `THIRD-PARTY-SERVICES-AND-ATTRIBUTIONS.md`
- `PRE-PUBLICATION-LEGAL-CHECKLIST.md`

## Important publication requirements

The policy set intentionally contains placeholders for the actual registered operator, address, monitored legal/privacy contacts, governing law, courts/venue and jurisdiction-specific privacy provisions. Complete these fields and obtain qualified local legal review before public or commercial launch. This code release does not constitute legal advice or a jurisdiction-specific compliance certification.

The repository's existing `LICENSE` (Apache License 2.0) is preserved. These policy drafts do not narrow or replace Apache-2.0 rights for covered source code.

## Runtime behaviour

- Legal page route: `#page-legal`, navigated through the **Legal & Privacy Center** sidebar item and footer links.
- Local acknowledgement key: `terravex.legal.acknowledgement.v1` in this browser only. It is not transmitted and is not an identity-verified e-signature.
- Legal documents, CSS and JS are included in the service-worker app-shell cache at `terravex-apex-shell-v72`.
- The in-app Privacy summary describes the reviewed v71 data flows; update the policy before adding accounts, analytics, cloud uploads, hosted storage or any changed external solver payload.
