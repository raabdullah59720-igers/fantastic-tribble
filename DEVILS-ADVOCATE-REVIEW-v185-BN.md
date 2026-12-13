# Devil's Advocate Review — v185

## প্রধান failure modes ও প্রতিরোধ

| সম্ভাব্য ব্যর্থতা | v185 প্রতিরোধ | অবশিষ্ট ঝুঁকি |
|---|---|---|
| পুরোনো geometry থেকে নতুন drawing | Section 01 revision matching | External files may be incorrectly labelled by their author |
| metre/mm mix-up | Strict metre input + R2000 `$INSUNITS=4` output | User may enter a wrong numeric value with correct unit label |
| Room/Wall boundary mismatch | v172 polygon, overlap, wall-thickness and opening validation | Complex topology/curved wall and tolerance cases need more tests |
| Structural member বাইরে চলে যাওয়া | Full column envelope, beam endpoint, shear-wall envelope and foundation plan checks | Structural force/capacity and load path are not solved here |
| Missing MEP route details | Required 3D route points, size and sourceRef | Route is not checked for pressure, flow, cable capacity or clashes |
| Fire route mistaken for approval | Explicit route-only labels and permanent life-safety HOLD sheet | A reviewer could still misread a geometric route as approved |
| Survey coordinates mistaken as surveyed | CRS/datum/sourceRef required; unverified status in schedules | Source document authenticity is not independently checked |
| Existing output overwritten | New v185 folder + path collision skip | User may manually overwrite files outside Output Command Center |
| Field overlay disappearing | Separate base field buffer and engineering detail buffer | Browser/WebGL acceptance still requires live deployment testing |
| Huge model slowing monitor | 2,400-segment overlay cap | Large detail models may be visually truncated; current snapshot exposes segment count but not full semantic paging |
| CAD sheet mistaken as plotted sheet | Model-space title block and Paper Space HOLD | Paper Space/CTB/STB and Desktop plotting remain unfinished |

## Release judgement

v185 is suitable as an additive **design coordination and detail export layer** for explicit source geometry. It is not suitable as a standalone engineering design authority or construction approval engine. The highest-value next development is a proper Paper Space/plot pipeline plus independently benchmarked discipline solvers and semantic IFC coordination.
