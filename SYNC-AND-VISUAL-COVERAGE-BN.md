# v167.0.0 — Synchronization & Visual Coverage

## 1. Canonical data path

`01B` composition event `terravex:design-catalog-selected`-এর `components` array-কে 03 monitor-এর source of truth ধরা হয়। আগের `TERRAVEX_ACTIVE_CATALOG_DESIGN` stale থাকলেও নতুন event-এর component list অগ্রাধিকার পায়। Latest-wins animation-frame queue একই frame-এ একাধিক rapid selection change-কে একটি rebuild-এ coalesce করে।

`SYNCED` status দেওয়ার আগে যাচাই হয়:

- normalized full component JSON snapshot;
- compact selection fingerprint ও component count;
- renderer catalog component count;
- component visual manifest count;
- manifest-এর ordered ID sequence।

সংক্ষিপ্ত hash শুধু display/cache key; exact snapshot তুলনা আলাদাভাবে করা হয়। তাই শুধু hash বা ID count মিলে গেলে SYNCED দেখানো হয় না।

## 2. Selector event pathways

- category card add/remove;
- composition preview refresh after Section 01 change;
- generate/apply composition;
- pile advisor থেকে design add;
- composition basket chip remove;
- clear/restore composition.

সব add/remove preview path `publishCompositionPreview()` ব্যবহার করে। পূর্বে basket chip remove event dispatch করত না; v167-এ সেটি সংশোধিত হয়েছে।

## 3. Catalogue scope

| Catalogue group | Records |
|---|---:|
| Building concepts | 32 |
| Architecture | 33 |
| Staircase | 20 |
| Window | 20 |
| Future structural concepts | 120 |
| **PDF-derived total** | **225** |
| Curated pile options | 20 |
| **Total selectable records** | **245** |

সব 245 record-এর জন্য visual family, annotation-only, অথবা explicit hold classification যাচাই করা হয়েছে।

## 4. What 03 displays

- building profile / footprint-conforming massing;
- facade, window, door, balcony, roof, ceiling and interior cues;
- floor-to-floor stair family geometry;
- structural frame / column / beam / slab / roof / retaining-wall coordination cues;
- site, pool, landscape, gate and boundary overlays;
- lighting, HVAC, fire, CCTV/security, rainwater, smart-home and soundproofing coordination symbols;
- per-component manifest: name, category, group, source status, source page, visual kind and render basis.

## 5. Pile catalogue safety

Pile catalogue entries have different semantics. Pile construction systems can receive a schematic pile-type cue. Load-transfer behaviours are annotation-only and do not create false pile geometry. Supported group arrangements may receive a schematic group cue. Battered/raker pile and piled-raft arrangements requiring specialist/global models remain HOLD. The Live 3D display does not determine pile capacity, spacing, pile-cap design or geotechnical suitability.

## 6. Source fidelity limits

The 225 PDF-derived records include many `SOURCE_EXTRACTED_NAME_ONLY` records. Their source text does not contain a complete dimensioned CAD definition. v167 therefore preserves exact selected catalog identity and maps each option to its named visual family, but it cannot truthfully claim pixel-/geometry-identical reproduction of a source drawing that contains no such geometry. The monitor flags missing source dimensions and identifies the view as schematic. The 32 building names are present in the named profile map; window and stair styles use the available family rules. User-entered Section 01 footprint, storeys and dimensions remain the governing building envelope.

`SYNCED` means selection identity and renderer manifest are consistent. It does not mean structural approval, BIM equivalence, code compliance or construction readiness.
