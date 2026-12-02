# TABGES v104.0.0 — Upgrade & Devil’s Advocate Report

## Delivered
- Common misspellings are corrected conservatively when a unique building vocabulary match exists.
- English, Bangla and common Romanised Bangla aliases are canonicalised before the existing project parser runs.
- Follow-up instructions continue to use the stored project and active floor range.
- Added floor space schedule types: kitchen, living/dining/study rooms, classrooms, labs, libraries, wards, ICU, operating/consultation rooms, conference rooms, reception, gym, cafeteria, storage, laundry, server/prayer rooms and shops.
- Added architectural-style and facade-material preference fields.
- Added 3D conceptual OBJ + MTL export.
- Existing 2D SVG/DXF exports remain and are relabelled clearly.
- Expanded report includes floor schedule, room programme, validation, recent chat and revision log; report HTML has a Print / Save as PDF action.

## Devil’s Advocate constraints
1. **Not any language / not unrestricted AI:** This is a bounded local interpreter with aliases and fuzzy word correction. It is not an LLM and cannot reliably infer every free-form design instruction.
2. **No hidden guessing:** Unrecognised/ambiguous messages leave the model unchanged and return a clarification. Fuzzy matching is conservative and limited to a known building vocabulary.
3. **No API key in GitHub Pages:** Full multilingual conversational reasoning requires a separately hosted secure AI backend. Do not put provider keys in browser JavaScript.
4. **OBJ is a concept mass:** The OBJ represents the overall conceptual building prism, floor plates and core; it is not detailed wall/door/window or structural BIM geometry. The MTL file should be kept beside the OBJ.
5. **2D exports remain schematic:** SVG and DXF do not represent detailed room dimensions, code-compliant working drawings or construction issue sheets.
6. **Report PDF workflow:** The report downloads as HTML. Open it and choose Print → Save as PDF; this avoids a fragile embedded PDF generator and supports Unicode report text.
7. **Engineering boundary:** No FEM, reinforcement, foundation/geotechnical, MEP, fire/life-safety, permit compliance or construction approval is generated in this patch.

## Preservation
- Existing TABGES storage key and schema version remain compatible; older floor records are migrated with an empty `spaces` array in memory.
- Existing project IDs, saved messages, revisions, floor ranges and project settings are retained.
- No unrelated TerraVex module code was intentionally changed.

## Verification
- TABGES focused regression suite: **39/39 assertions passed**.
- Covered typo correction, Romanised Bangla, Bangla numerals/phrases, common English number words, per-apartment room assignment, healthcare spaces, single-floor targeting, destructive height-reduction protection for programmed spaces, range syntax, out-of-range blocks, SVG/DXF annotations, OBJ vertex/face index bounds, MTL references, report escaping and legacy schema compatibility.
- JavaScript syntax and source integration are checked separately before packaging.
