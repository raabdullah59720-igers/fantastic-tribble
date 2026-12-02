# TERRAVEX v100 — START HERE

## Upgrade
**Unified Civil & Structural Engineering Intelligence System**

This is a patch-only integration release for the installed TerraVex Engineering Workbench. It does not contain the full application ZIP and does not replace v90–v99 discipline modules.

## What it adds

1. **Shared project/module registry** — reads the currently available snapshots from CAD, 3D solids, BIM clash, independent 3D monitors, v92 structural solver, v96 material/section, v97 steel, v98 RCC, v99 foundation/geotechnical, v93 BOQ/BBS, v95 optimization and v94 Copilot.
2. **Structural-to-foundation load-transfer wizard** — prepares a traceable transfer from one restrained v92 support node and one selected result combination into v99 foundation input fields. The engineer must explicitly confirm serviceability suitability and the mapping of v92 global X to footing B or L.
3. **Stale-transfer guard** — prevents application if the v92 model or selected node/combination result changes after preview.
4. **Revision baseline and impact map** — compares session snapshots and indicates possible downstream modules that should be re-run. It does not automatically rerun them.
5. **Unified evidence output** — HTML report, JSON project pack, module-register CSV and Print/Save PDF.

## Structural-to-foundation transfer rules

- v92 reaction values are taken from the selected restrained support node and selected combination.
- The v92 solver calculates support reactions as `K·u − F`; its global vertical support reaction is `Ry`.
- The mapping assumes global +Y is vertical. Positive `Ry` becomes positive compression `N` in the v99 footing form; negative `Ry` becomes positive uplift.
- The horizontal action passed to v99 is `−Rx`. User must explicitly choose whether the v92 global X direction maps to footing B (`Hx`) or footing L (`Hy`).
- v92 planar `Mz` is retained in the evidence record but is **not** written into v99 `Mx` or `My`. Those must come from a compatible 3D analysis or a separately reviewed calculation.
- Only one support node and one combination are transferred per preview. Other supports/footings must be processed separately; do not sum unrelated reactions into one footing.
- The load reference and SLS confirmation are user declarations, not automatic classification by TerraVex.
- Applying the preview only populates v99 input fields. It does not automatically run v99 foundation review or verify all missing soil, footing, moment, settlement and reinforcement inputs.

## Install prerequisites

Install the official upgrade chain through **v99** first. The installer checks for v92–v99 runtime assets, the AI Engineering Workbench host, v99 HTML references and v99 service-worker entries before changing the project.

See `INSTALLATION_AND_ROLLBACK_V100.md` for exact steps.
