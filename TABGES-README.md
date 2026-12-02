# TERRAVEX TABGES v103.0.0

**TERRAVEX Automatic Building Generation & Engineering System** is an additive, independent panel inside the existing TerraVex application.

## What this release implements

- A separate Engineering Sector navigation item and panel.
- Message-style building instructions with incremental project updates.
- Local-language normalization for Bangla numerals, common Bengali terms and common romanised Bangla phrases, plus English instruction patterns.
- Above-ground concept generation from 1 through 100 storeys. Requests above 100 are blocked.
- Persistent floor-range context, so a later room instruction can continue to affect the last selected range (for example, floors 2–20).
- Ground-floor parking/lobby/entrance features, unit counts, bedroom/bathroom counts, balconies, roof programme, plot dimensions, footprint dimensions and floor-to-floor height.
- Browser-local project memory, revision snapshots and one-step Undo.
- A schematic 2D floor-plan preview and a concept 3D massing model. Three.js loads on demand through the application's existing external-library loader; an SVG isometric fallback remains available if WebGL/CDN loading fails.
- Export of project JSON, floor schedule CSV, schematic R12 DXF subset, floor-plan SVG and HTML review report.
- Explicit missing-input, high-rise and non-verification warnings.

## Example conversation

1. `I want a 100-storey residential tower.`
2. `Ground floor should have parking, a main entrance and a lobby.`
3. `Floors 2 to 20 should have 4 apartments on each floor.`
4. `Each apartment should have 3 bedrooms, 2 bathrooms and a balcony.`
5. `Add a rooftop garden and solar array.`
6. `Plot dimensions are 40 ft x 60 ft.`
7. `Building footprint 30 m x 20 m.`

The project is updated incrementally. The active floor range is retained for relevant follow-up instructions. When an instruction cannot be mapped safely, no building-model change is applied and TABGES explains the supported instruction types.

## Runtime and privacy

- Project memory is saved in the current browser's local storage. It is not cloud-synced in this release. Export the JSON project file for a portable backup.
- The natural-language interpreter in this package is a bounded local parser, not an unrestricted hosted LLM. It recognises the documented command families and does not silently invent geometry for an unknown prompt.
- Full free-form conversational reasoning requires a separately deployed secure model endpoint. GitHub Pages is static hosting; do not put a model API key in browser JavaScript.
- Three.js is requested only when the TABGES panel is opened. If it cannot load or WebGL is unavailable, the lighter SVG concept preview remains.

## Engineering boundary

The 100-storey limit applies to the TABGES **concept project, floor schedule and visual massing generator**. It does not mean a 100-storey building is structurally designed or safe. This release does not perform high-rise structural FEM, reinforced-concrete or steel member design, foundation/geotechnical design, fire/life-safety compliance, MEP design, detailed construction drawings, IFC BIM authoring, permit checks or construction certification. The generated 2D plan is schematic; the DXF is a basic R12 line/text review subset. Any real project requires surveyed site inputs, adopted jurisdictional codes, appropriate specialist analysis and independent professional approval.

## QA

Run the new focused regression suite from this directory:

```bash
node test-tabges-building-engine.cjs
```

It covers parser scope, 100-storey limits, English/Bangla/romanised-Bangla examples, retained floor ranges, destructive-change protection, units conversion, output formats, injection-safe report labels and application-shell references.
