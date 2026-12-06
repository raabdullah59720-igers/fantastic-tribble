# QA Files — v143 (ঐচ্ছিক)

App ব্যবহার করতে Node.js বা Python QA dependency লাগবে না। এই folder-এর scripts developer/source verification-এর জন্য।

## 1) Source-level master CAD test
Repository root থেকে:

```powershell
$env:TVX_ROOT = (Get-Location).Path
node .\QA\test-master-cad-v143.cjs
```

`TVX_SHAPE_DXF_DIR` environment variable দিলে ওই directory-র `*-2d.dxf` ও matching `*-3d.dxf` pair-গুলোকে 2D+3D master-এ merge করে test করবে।

## 2) Runtime ZIP smoke-test
এটি browser DOM mock ব্যবহার করে current source modules load করে। Repository root থেকে:

```powershell
$env:TVX_ROOT = (Get-Location).Path
$env:TVX_OUT_DIR = (Join-Path (Get-Location).Path 'QA-OUTPUT')
node .\QA\test-field-package-runtime-v143.cjs
```

এটি একটি নতুন, unique runtime-test ZIP তৈরি করবে; existing project data পরিবর্তন করবে না। Test-এর generated ZIP-টি পরে manually extract করে check করা যায়।

## 3) Independent DXF audit (optional)
Python `ezdxf` লাগবে:

```powershell
python -m pip install ezdxf
python .\QA\audit-master-cad-v143.py .\QA\SAMPLE-OUTPUTS\EXAMPLE-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES-v143.dxf
```

Audit script fail করলে returned DXF audit errors/fixes ও layer/units fields inspect করুন।
