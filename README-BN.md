# QA bundle ব্যবহার

এই folder-এর test files GitHub application repository-তে upload করার প্রয়োজন নেই।

## Automated tests

Node.js 18+ ব্যবহার করে extracted package root থেকে চালান:

```bash
node QA/tests/test-apex-geospatial-core-v161.cjs PATCH/terravex-apex-geospatial-v161.js
node QA/tests/test-apex-geospatial-export-v161.cjs PATCH/terravex-apex-geospatial-v161.js
node QA/tests/test-apex-geospatial-integration-v161.cjs PATCH
```

Independent DXF parser test-এর জন্য Python ও `ezdxf` প্রয়োজন:

```bash
python -m pip install ezdxf
python QA/tests/verify-dxf-v161.py QA/results/georef-test-v161.dxf
```

Original HTML ID comparison-এর জন্য original baseline-এর `index.html` এবং `PATCH/index.html` দিন:

```bash
python QA/tests/audit-html-ids-v161.py ORIGINAL/index.html PATCH/index.html
```

`QA/results/`-এ এই release build-এর recorded test outputs রাখা হয়েছে। এগুলো এই build-এর test evidence, user-এর live production deployment-এর test নয়।
