# TERRAVEX v99 — Engineering Reference Notes

The following documents inform the module's terminology, input traceability and limited calculation screens. They do **not** mean the module implements all clauses or methods in those documents.

## Bangladesh National Building Code 2020

- BNBC 2020, Part 6, Chapter 3, Section 3.9.1 (General): shallow foundations require adequate bearing and structural capacity with tolerable settlements; the resultant pressure location is preferably within B/6 of the footing centre. Section 3.9.2 specifies different load-combination considerations for bearing and settlement. This module includes only a simplified middle-third screen and a user-entered load-reference field; it does not implement all BNBC combinations or the bearing-capacity clauses.
- Gazette-hosted text: https://rmgcode.com/files/safety/bnbc2020/part-6-chapter-3.pdf
- Gazette-enhanced full BNBC PDF: https://www.hbrcbd.org/wp-content/uploads/2023/12/BNBC-2020-Gazetted-Enhanced-unlocked.pdf

## US Army Corps of Engineers

- EM 1110-1-1905, *Geotechnical Design of Shallow Foundations on Soils*, publication date 22 July 2025. Used as current context for shallow-foundation design, field investigation, bearing and settlement considerations; v99 does not implement the complete manual.
- Official USACE publications catalogue: https://www.publications.usace.army.mil/usace-publications/engineer-manuals/
- Manual PDF: https://www.publications.usace.army.mil/Portals/76/Publications/EngineerManuals/EM_1110-1-1905.pdf

## FHWA — Immediate settlement screening

- FHWA / U.S. DOT, *CPT-Based Geotechnical Design Manual, Volume 2: CPT-Based Design of Foundations—Methods*, Table 3.9 shows an immediate-settlement relationship of the form `wi = Iq × qnet × B / E0`. v99 implements this as a deliberately simplified screening equation only when the user supplies Iq, qnet, B and E0/Es. It does not derive Iq or Es, nor does it replace a layered strain-influence method.
- Report: https://rosap.ntl.bts.gov/view/dot/60924
- Related FHWA discussion of modified Schmertmann immediate settlement: https://www.fhwa.dot.gov/publications/research/infrastructure/structures/bridge/15080/004.cfm

## Primary consolidation settlement

- Pennsylvania Department of Transportation, Geotechnical Engineering Manual, Publication 293, Chapter 7 (April 2025), Section 7.5.2.1, presents the normally consolidated layer equation `Sc = H Cc/(1+e0) log10(pf/po)`. v99 uses this equation with user-supplied effective stresses at each layer and explicitly blocks unloading/rebound because overconsolidated recompression is not implemented.
- Manual: https://www.pa.gov/content/dam/copapwp-pagov/en/penndot/documents/public/pubsforms/publications/pub%20293.pdf

## FHWA — Driven pile foundations

- FHWA-NHI-16-009, *Design and Construction of Driven Pile Foundations — Reference Manual, Volume I* (2016), covers site characterization, geotechnical parameters/reporting, pile selection, geotechnical and structural limit-state aspects. v99 does not calculate shaft/toe resistance; it only aggregates per-pile resistance values explicitly supplied by the user and requires a traceable geotechnical calculation/load-test reference for an integrated review.
- Manual: https://www.fhwa.dot.gov/engineering/geotech/pubs/gec12/nhi16009_v1.pdf

## Interpretation boundary
- A named reference in the UI is an evidence pointer, not proof that the cited report is correct or applicable.
- The selected formulas are limited methods, not universal methods for every soil, footing shape, load path or groundwater condition.
- The module output is preliminary screening and quantity preparation. A geotechnical/structural engineer must check applicability, load combinations, subsurface data, water level, settlement criteria, stability modes and governing code before design decisions.
