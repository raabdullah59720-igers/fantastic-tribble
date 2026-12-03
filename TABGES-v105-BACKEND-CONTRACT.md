# TABGES v105 Secure AI / CAD Review Backend Contract

This document defines the optional endpoint used by the static GitHub Pages frontend. It does not ship a hosted AI model.

## Security requirements
- Deploy on HTTPS. Local HTTP is allowed only for `localhost` development.
- Keep provider API keys on the server, never in JavaScript, HTML, localStorage, or a public repository.
- Authenticate/rate-limit users; enforce request-size limits; malware-scan uploaded files; use short retention and disclose retention policy.
- Treat prompt text, uploaded drawings, OCR, IFC/DXF text and model output as untrusted data.
- Do not execute code returned by the model. Return JSON only and validate against the schema below.
- For cross-origin deployments, configure explicit CORS allow-list. The frontend sends same-origin credentials only.

## Prompt request
`POST application/json`

```json
{
  "protocol": "TABGES-PROMPT-ENGINE/1.0",
  "task": "interpret_building_design_instruction",
  "systemPrompt": "...",
  "instruction": "Add a two-bedroom apartment to floors 4–8...",
  "project": { "schemaVersion": 1, "storeys": 8, "floors": [] },
  "conversation": [],
  "responseSchema": {
    "reply": "string",
    "clarificationRequired": "boolean",
    "questions": "string[]",
    "confidence": "number 0..1",
    "projectPatch": "allow-listed object"
  }
}
```

## Prompt response

```json
{
  "reply": "Floors 4–8 have been updated with the requested apartment programme.",
  "clarificationRequired": false,
  "questions": [],
  "confidence": 0.78,
  "projectPatch": {
    "floors": [
      {
        "level": 4,
        "unitsPerFloor": 2,
        "bedroomsPerUnit": 2,
        "bathroomsPerUnit": 2,
        "spaces": [
          {"type":"kitchen","label":"Kitchen","count":1,"perUnit":true},
          {"type":"living-room","label":"Living room","count":1,"perUnit":true}
        ]
      }
    ]
  }
}
```

Allowed patch keys: `name`, `storeys`, `buildingType`, `floorToFloorM`, `plot`, `footprint`, `designStyle`, `facadeMaterial`, `roofFeatures`, `floors`. Floor keys: `level`, `label`, `role`, `unitsPerFloor`, `bedroomsPerUnit`, `bathroomsPerUnit`, `parking`, `lobby`, `entrance`, `balcony`, `liftCore`, `stairCore`, `spaces`. Unknown keys are ignored by the frontend. Dimensions are metres. Storeys 1–100; floor height 2–8 m; plot/footprint sides 1–500 m; units/floor 0–200; bedrooms/bathrooms 0–12.

If ambiguity exists, return `clarificationRequired:true`, one or more concise questions, and omit `projectPatch`.

## Uploaded drawing review request

```json
{
  "protocol": "TABGES-DRAWING-REVIEW/1.0",
  "task": "review_uploaded_building_design",
  "question": "What is missing from this drawing?",
  "project": {},
  "localScan": {},
  "file": {
    "name": "uploaded-plan.dwg",
    "mimeType": "application/acad",
    "size": 123456,
    "base64": "..."
  }
}
```

Return `{ "reply": "...", "findings": ["..."], "limitations": ["..."] }`. Never state code compliance or construction readiness solely from an upload. Distinguish detected evidence from inferred/unknown items. If the file is unsupported or unreadable, say so.
