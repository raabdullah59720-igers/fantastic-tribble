# TABGES v105.0.0 — Advanced CAD / Prompt / Design Review Upgrade

## Scope
এই incremental upgrade বিদ্যমান TABGES v104 project schema ও local project key অপরিবর্তিত রেখে Advanced CAD & Prompt Workbench যুক্ত করে। Existing panel, navigation, floor programme, conversation history, undo revisions, 100-storey cap এবং v104 exports সংরক্ষিত।

## নতুন Feature
1. **Advanced Prompt Orchestrator** — secure server-side AI endpoint-এর জন্য structured request/response contract; natural-language prompt, current project এবং recent conversation context পাঠায়।
2. **Allow-listed AI project patch** — AI response থেকে শুধু অনুমোদিত building fields apply হয়; storey count, dimensions, unit count, room programme, floor features ও facade/style সীমার মধ্যে validate করা হয়। Arbitrary code বা HTML execute করা হয় না।
3. **Wireframe Monitor Mode** — বিদ্যমান WebGL 3D monitor-এ wireframe grid/edge view; WebGL unavailable হলে SVG wireframe fallback।
4. **2D AutoCAD-compatible DXF** — selected-floor plan with wall/space/core/dimension/annotation layers and millimetre drawing coordinates.
5. **2D Section DXF + SVG** — A-A / B-B schematic vertical section with level lines, core, columns, selected floor marker and floor-height notes.
6. **3D DXF surface export** — exterior envelope, floor plates, core and indicative columns exported as DXF `3DFACE` entities.
7. **3D Wireframe DXF** — 3D grid, level and core lines exported as DXF `LINE` entities.
8. **Design file upload & evidence scan** — local inspection for ASCII DXF, IFC STEP, OBJ, MTL, SVG and TABGES JSON. DXF review counts entities, layers, dimension objects, text and likely section/elevation/door/window/structural/MEP evidence. IFC review counts selected building element classes.
9. **Remote document review option** — DWG, Revit, PDF and raster-image file bytes can be sent only when a configured endpoint exists and the user checks the consent box and confirms the send.
10. **Review report download** — upload scan can be downloaded as HTML and printed/saved to PDF.

## Autodesk DXF Format Notes
- Exports use ASCII DXF R12 (`AC1009`) with `LINE`, `TEXT`, layer tables and `3DFACE` where applicable.
- 2D plan/section drawings use millimetre coordinate values. The export note says to inspect drawing units in AutoCAD.
- 3D surface export uses `3DFACE`; it is not a native DWG, ACIS solid, parametric BIM model or construction-certified model.
- Autodesk DXF references: https://help.autodesk.com/cloudhelp/2020/ENU/AutoCAD-DXF/files/GUID-D939EA11-0CEC-4636-91A8-756640A031D3.htm and https://help.autodesk.com/cloudhelp/2020/ENU/AutoCAD-DXF/files/GUID-747865D5-51F0-45F2-BEFE-9572DBC5B151.htm

## AI Endpoint Boundary
GitHub Pages is a static frontend and does not host a private LLM or secure provider key. The endpoint URL is optional and user-configured. Without it, the existing bounded local phrase interpreter continues to work; it is not unrestricted ChatGPT-like language understanding. See `TABGES-v105-BACKEND-CONTRACT.md` for the JSON contract. Provider credentials must remain server-side.

## Upload Review Boundary
- Local supported parsers inspect file structure and observable evidence only.
- “NOT EVIDENT” does not prove that an item is absent from the full project; it may be on another sheet, external reference, block, or file.
- DWG/Revit/PDF/image extraction is not claimed locally. Remote analysis is opt-in and sends the selected file to the endpoint.
- No OCR, raster vectorization, complete BIM semantic audit, clash validation, code compliance, structural analysis, or construction approval is claimed.

## Devil’s Advocate Safeguards
- No arbitrary code execution from AI output.
- Project patch schema is allow-listed and numeric ranges are validated.
- Destructive storey reduction is blocked if configured floor data would be lost.
- Missing/ambiguous prompt data should return clarification rather than guessed design values.
- AI confidence is displayed only as model confidence, not engineering accuracy.
- Uploaded file transmission requires explicit user consent.
- No API key is stored in frontend code or localStorage.
- 100-storey output remains schematic; high-rise design needs project-specific code basis, geotechnical data, qualified analysis and independent professional approval.

## Verification
- Existing TABGES core regression suite: 39/39 assertions passed.
- New advanced workbench suite: 13/13 assertions passed.
- Generated 2D plan, A-A section, B-B section, 3D surface and 3D wireframe DXF files were opened with `ezdxf 1.4.4`; all reported AC1009 and 0 audit errors. The 100-storey wireframe sample contained 1,039 LINE entities; the 3D surface sample contained 136 3DFACE entities.
- JavaScript syntax checks passed for all 60 top-level `.js` files; static asset linkage passed; 1,866 HTML IDs were checked with zero duplicates; CSS brace balance and service-worker asset registration passed.
- Browser end-to-end rendering was not certified in this build environment; deployment smoke test remains required.
