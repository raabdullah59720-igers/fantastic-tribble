#!/usr/bin/env bash
set -euo pipefail
QA_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PATCH_DIR="${1:-$(cd "$QA_DIR/../PATCH" && pwd)}"
PATCH_DIR="$(cd -- "$PATCH_DIR" && pwd)"
for f in "$PATCH_DIR"/*.js; do node --check "$f"; done
node "$QA_DIR/test-static-integration-v184.cjs" "$PATCH_DIR"
node "$QA_DIR/test-intelligent-room-layout-v184.cjs" "$PATCH_DIR"
python3 "$QA_DIR/test-dxf-roundtrip-v184.py" "$QA_DIR/v184-adjacency-plan.dxf" "$QA_DIR/v184-room-3d.dxf"
bash "$QA_DIR/run-qa-v183.sh" "$PATCH_DIR"
echo 'PASS: TerraVex cumulative v184 QA completed.'
