#!/usr/bin/env bash
set -euo pipefail
QA_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PATCH_DIR="${1:-$(cd "$QA_DIR/../PATCH" && pwd)}"
OUT_DIR="$QA_DIR/out-v183"
command -v node >/dev/null 2>&1 || { echo 'Node.js is required.' >&2; exit 2; }
command -v python3 >/dev/null 2>&1 || { echo 'Python 3 is required.' >&2; exit 2; }
for f in "$PATCH_DIR"/*.js; do node --check "$f"; done
node "$QA_DIR/test-cad-master-v171.js" "$PATCH_DIR"
node "$QA_DIR/test-discipline-detailing-v170.js" "$PATCH_DIR"
TERRAVEX_PATCH_DIR="$PATCH_DIR" node "$QA_DIR/test-architectural-geometry-master-v172.cjs"
python3 "$QA_DIR/test-dxf-roundtrip-v172.py"
node "$QA_DIR/test-unified-design-development-v183.cjs" "$PATCH_DIR"
node "$QA_DIR/test-static-integration-v183.cjs" "$PATCH_DIR"
rm -rf "$OUT_DIR" && mkdir -p "$OUT_DIR"
node "$QA_DIR/generate-dxf-fixtures-v183.cjs" "$PATCH_DIR" "$OUT_DIR"
python3 "$QA_DIR/test-dxf-roundtrip-v183.py" "$OUT_DIR"
echo 'PASS: TerraVex cumulative v183 QA completed.'
