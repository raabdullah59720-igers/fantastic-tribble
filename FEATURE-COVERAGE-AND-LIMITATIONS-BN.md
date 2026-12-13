# v185 Feature Coverage & Limitations

## বাস্তবায়িত

| Scope | v185 output / integration | Classification |
|---|---|---|
| Room-by-room geometry | v172 room polygon ভিত্তিক per-floor plan, room area schedule | Explicit geometry only |
| Wall thickness & junction | Wall thickness plan, wall junction endpoint register/detail sheet | Geometry check; connection design নয় |
| Door/window frames & schedule | Door/window schedule, explicit frame section schedule/detail | Frame inputs only; anchorage/lintel design নয় |
| Floor-specific plan | প্রতি v172 floor-এর আলাদা R2000 plan | Revision-linked geometry |
| Staircase & lift | Stair plan, lift shaft plan, schedules, 3D overlay | Preliminary geometry; egress/vendor approval নয় |
| Roof & drainage | Roof outline/drain plan, drain register, explicit drainage design register | Hydraulic sizing পুনরায় solve হয় না |
| Façade & elevation | Explicit exterior wall elevation ও facade element schedule | Façade structural/wind design নয় |
| Building sections | Building level/envelope section | Slab/beam/foundation depth অনুমান করে না |
| Structural grid | Explicit X/Y grid axes | User-provided coordinates |
| Beam & column | Framing plan ও 3D wireframe | Section geometry only; member design নয় |
| Slab & shear wall | Plan outlines ও 3D wireframe | Thickness/geometry input only |
| Foundation | Explicit foundation plan/3D wireframe | Geotechnical capacity/settlement design নয় |
| RCC reinforcement | User/engineer-entered BBS schedule ও schematic detail | Design-derived rebar নয় |
| Steel connection | User-entered connection register ও sketch | Bolt/weld limit-state design নয় |
| Structural analysis drawings | Source-referenced member response register/DXF | নতুন FEM solve নয় |
| HVAC/Electrical/Plumbing/Drainage | Explicit XYZ route DXF ও schedule | Flow/pressure/voltage calculations নয় |
| Fire protection | Explicit sprinkler/fire-alarm routes | Hydraulic/fire strategy approval নয় |
| Fire escape & egress | Explicit egress route geometry | Travel distance/capacity/code compliance নয় |
| Medical gas | Explicit medical-gas route DXF | Pressure, purity, medical standard approval নয় |
| Survey coordinates | CRS/datum/source-tagged control register and point DXF | Independent survey certification নয় |
| Setback/parking/landscape | Explicit polygon plan DXF | Authority/zoning verification নয় |
| Native dimensions | v171 R2000 native model-space DIMENSION entities in supported sheets | Non-associative to parametric model |
| Title block | Model-space sheet border/title block | True Paper Space নয় |
| Paper Space | Explicit HOLD sheet | Not implemented in current writer |
| BOQ/BBS | Geometry-based quantity schedule + entered BBS schedule | No market rate/labour/certified takeoff |
| CAD validation/evidence | Basic DXF gate, output manifest, SHA-256 manifest from Output Command Center | No AutoCAD Desktop acceptance claim |
| 3D monitor | Independent, colour-coded engineering detail wireframe overlay | Not solid BIM / not FEM result rendering |

## 3D monitor overlay

- Architectural walls/openings, explicit stairs/lifts, structural columns/beams/slabs/shear walls/foundations, grid references, MEP routes, egress, site drainage/parking/landscape and roof outline are converted to bounded line-segment buffers.
- Overlay is source-revision gated and capped for monitor performance.
- It is drawn as an additional layer; v185 stores the previous Field Design Overlay separately and recombines both buffers.
- It does not create a closed solid, semantic IFC object, material shader, or structural stress contour.

## Not implemented / HOLD

- Full 3D building frame/shell FEM, nonlinear analysis, P-Delta, modal/response spectrum, full seismic/wind design.
- Complete BNBC/ACI/AISC RCC/Steel member and connection design.
- Design-derived reinforcement and approved BBS.
- Full geotechnical bearing/settlement/pile group/soil-structure interaction.
- HVAC load/duct pressure, electrical short circuit/voltage drop, plumbing hydraulics, fire hydraulics and medical-gas engineering solvers.
- Code-compliant fire egress, accessibility and occupancy verification.
- Surveyor-certified CRS/coordinate control.
- Semantic BIM/IFC authoring and full discipline clash resolution.
- True Paper Space layouts, plot configurations, CTB/STB and PDF sheet plotting.
- AutoCAD Desktop / Autodesk application acceptance testing.

## Engineering boundary

A generated DXF proves that the supplied coordinates and attributes were exported in the declared file format. It does not prove structural adequacy, code compliance, fire safety, survey accuracy, vendor suitability or construction approval. All disciplines remain subject to competent professional review and their own verified calculations.
