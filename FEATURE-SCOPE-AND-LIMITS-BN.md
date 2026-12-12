# TERRAVEX v164 — Deep Engineering Scope & Devil's Advocate Review

## কেন v164 দরকার হয়েছে

v163 Parametric Frame Builder কেবল একটি initial user-defined D/L/W factor set তৈরি করত। কিন্তু existing `engineering-structural-analysis-engine-v92.js` ইতিমধ্যে এক analysis run-এ সর্বোচ্চ ১২টি combination গ্রহণ করতে পারে। v164 এই solver capability-কে usable internal workflow-এ আনে।

## Implemented improvements

### 1. Combination matrix
- সর্বোচ্চ ১২টি নামযুক্ত combination।
- প্রতিটি row-এ পৃথক D, L ও W factor।
- D/L factors non-negative; W signed, ফলে একই user-entered wind load-এর positive ও reverse-sign response তুলনা করা যায়।
- Duplicate name, blank name, non-finite factor, all-zero row এবং model-এ অনুপস্থিত load case সক্রিয় করা হলে reject করে।
- Combination factor-গুলো user-defined; v164 কোনো code-prescribed combination বানিয়ে দেয় না।

### 2. Model diagnostics
- Solver node/member ceilings।
- Duplicate/blank node ও member ID।
- Non-finite coordinate।
- Missing member endpoint, zero-length member এবং non-positive E/A/I/depth।
- Connected component ও isolated node screening।
- Recognized support type, restrained DOF count এবং applied load case coverage।
- Support DOF count কেবল screening; এটি সম্পূর্ণ structural stability proof নয়। Solver-এর singular stiffness error হলে analysis block হয়।

### 3. Numerical response checks
- প্রতিটি combination-এর result count ও finite response verification।
- Global force ও moment residual relative scaling-সহ পরীক্ষা।
- কোনো combination-এর equilibrium evidence অসম্পূর্ণ বা tolerance-এর বাইরে হলে status `REVIEW REQUIRED`।
- সব numerical checks ঠিক থাকলে status `RESPONSE CHECKS PASS`; এই wording ইচ্ছাকৃতভাবে code/design approval বোঝায় না।

### 4. Demand envelopes
প্রতিটি member-এর জন্য governing combination-সহ:
- Maximum absolute shear demand।
- Maximum absolute bending moment demand।
- Maximum resultant displacement demand।
- Maximum elastic extreme-fibre stress estimate।
- Maximum absolute axial-force demand।

এই মানগুলো demand/response result। Section capacity, material resistance, buckling, ductility বা member utilization নয়।

### 5. Inter-storey drift demand
Adjacent elevation level-এ একই X coordinate-এ থাকা node pair-এর horizontal displacement difference থেকে drift ratio তৈরি হয়। v164 কোনো BNBC/ASCE/অন্যান্য code limit স্বয়ংক্রিয়ভাবে ধরে নেয় না এবং drift check-কে code pass/fail বলে না।

### 6. Traceable outputs
- Combination-by-combination equilibrium table।
- Member demand envelope CSV।
- Model audit, factor matrix, drift demand ও solver limitations-সহ HTML report; browser print থেকে PDF করা যায়।

## Devil's Advocate findings — v164 যা সমাধান করে না

1. **একটি planar frame পূর্ণ Building Model নয়।** Floor diaphragm, perpendicular frame interaction, torsional response, slab distribution, shear wall ও spatial load path নেই।
2. **Load combinations user-defined।** Applicable project code অনুযায়ী সব governing load pattern, wind direction, earthquake, accidental eccentricity, uplift, snow/rain, temperature ও construction-stage combinations engineer-কে নির্ধারণ করতে হবে। v164 only existing D/L/W cases factor করে।
3. **2D FEM is first-order linear elastic।** P-Delta, nonlinear material, plastic hinge, staged construction, modal/dynamic response ও seismic spectrum procedure নেই।
4. **No member capacity design.** Elastic stress estimate দিয়ে RCC/steel pass/fail, reinforcement sizing, shear/torsion, anchorage, buckling বা connection design করা যাবে না।
5. **No soil or foundation design.** Soil investigation, SPT/CPT, settlement, pile group, lateral pile, liquefaction বা soil-structure interaction নেই।
6. **No MEP/fire sizing.** HVAC, electrical, plumbing, drainage, sprinkler ও egress code calculations নেই।
7. **No native BIM coordination.** IFC/Revit authoring বা whole-building discipline clash coordination নেই।
8. **No global 90%+ accuracy evidence.** ২৩টি software test and one generated test frame support only this v164 feature scope; they do not validate arbitrary structures or all engineering disciplines.

## Next development sequence to approach the user's broader target

### Phase A — 3D structural core (must precede building-wide structural claims)
- Independent 3D FEM formulation with 6 DOF/node, 3D beam stiffness, local axes, torsion, releases/springs and load transformations.
- Mesh convergence, patch tests, energy/equilibrium tests and cross-solver benchmark datasets.
- Slab/diaphragm, shear-wall and floor load distribution model.
- P-Delta and geometric nonlinearity; modal analysis and response-spectrum workflow.
- Code-prescribed load combination registry with versioned standards and documented clause mapping.

### Phase B — Complete member design
- RCC flexure/shear/torsion, axial-flexural interaction, punching, serviceability, detailing and seismic ductility.
- Steel section classification, local/global buckling, LTB, interaction, connections, bolts and welds.
- Independent hand-calculation fixtures for every design branch.

### Phase C — Geotechnical/foundation
- Borehole, laboratory, SPT/CPT and groundwater data model.
- Transparent empirical correlations with provenance and applicability range.
- Shallow foundation, raft, pile, lateral/uplift and settlement/SSI analysis.
- Geotechnical uncertainty and missing-data gates.

### Phase D — Architecture, MEP, fire, BIM and quantities
- Actual room/wall/opening/stair geometry and code constraints.
- MEP network solvers and fire hydraulic/egress checks.
- Semantic BIM/IFC elements and model-based clash detection.
- Model-derived BOQ/BBS and measurement reconciliation.

### Phase E — Validation and release
- Discipline-specific benchmark catalogues and reference project sets.
- Independent solver cross-check, sensitivity and uncertainty analysis.
- Real CAD desktop acceptance, drawing scale and plotting tests.
- Versioned code editions, audit trail, regression and rollback tests.

## Release accuracy statement

v164 does not claim 90%+ overall engineering accuracy. Its verified scope is limited to 2D frame load-combination execution and the specific automated tests listed in `QA/QA-RESULTS-v164.md`. The broader target requires the phases above and independently reviewed project validation.
