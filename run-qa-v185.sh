#!/usr/bin/env bash
set -euo pipefail
QA_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PATCH_DIR="${1:-$(cd "$QA_DIR/../PATCH" && pwd)}"
for f in "$PATCH_DIR"/*.js; do node --check "$f"; done
bash "$QA_DIR/run-qa-v184.sh" "$PATCH_DIR"
node "$QA_DIR/test-static-integration-v185.cjs" "$PATCH_DIR"
node "$QA_DIR/test-construction-detail-coordination-v185.cjs" "$PATCH_DIR"
python3 "$QA_DIR/test-dxf-roundtrip-v185.py" "$QA_DIR"/out-v185/*.dxf
printf '\nPASS: TerraVex cumulative v185 QA completed.\n'
