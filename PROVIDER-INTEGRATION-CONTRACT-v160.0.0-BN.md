# v160 Source-Provider Contract — Discipline Module Integration

The adapter is intended to receive real project-world geometry from the engineering modules. This is a registration API, not a substitute for those engineering modules.

## Registration

```js
window.TERRAVEX_ENGINEERING_LIVE_MODEL_SYNC_V160.registerProvider(
  'structural-model',
  ({ model, canonical, view, modelRevision }) => ({
    modelRevision,
    units: 'm',
    coordinateSystem: 'PROJECT_LOCAL_XY_METRES',
    classification: 'SOURCE STRUCTURAL MODEL · ENGINEER REVIEW REQUIRED',
    components: [
      {
        id: 'COLUMN-C1',
        category: 'STRUCTURAL',
        label: 'Column C1 axis',
        segments: [
          [[2.0, 3.0, 0.0], [2.0, 3.0, 3.6]]
        ]
      }
    ]
  })
);
```

## Accepted categories

- `STRUCTURAL`
- `FOUNDATION`
- `REINFORCEMENT`
- `MEP`
- `FIRE`
- `GEOTECHNICAL`
- `SURVEY`
- `OTHER`

`ARCHITECTURAL_ROOM` and `GRID_REFERENCE` are reserved for the built-in source collectors.

## Payload requirements

- `modelRevision` must exactly equal the canonical source model revision.
- `units` must be exactly `m`.
- `coordinateSystem` must be exactly `PROJECT_LOCAL_XY_METRES`.
- Each segment must have two finite `[x,y,z]` points.
- Zero-length, non-finite, excessively large or unsupported geometry causes atomic rejection of that provider payload.
- Maximum 5,000 components per provider and 12,000 aggregate overlay DXF segments.
- The live monitor has its own bounded line buffer; it may truncate when the legacy field-marker buffer consumes capacity. Status reports this.

## Survey caution

A category of `SURVEY` does not prove the data is a survey control network. A production survey provider must retain its source CRS, datum, benchmark, control-point and surveyor verification metadata. v160 still classifies survey outputs as requiring professional verification.

## Engineering responsibility

Only register geometry after the source module has calculated/derived it from the correct project model and transformed it to project-local metres. Do not create fake provider geometry to force a discipline to appear generated. `GENERATED · SOURCE PROVIDER` means geometry was received and validated for transport; it does not mean design safety, code compliance or construction approval.
