#!/usr/bin/env bash
set -euo pipefail
QA_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PATCH_DIR="${1:-$(cd "$QA_DIR/../PATCH" && pwd)}"
command -v node >/dev/null 2>&1 || { echo 'Node.js is required for v172 QA.' >&2; exit 2; }
command -v python3 >/dev/null 2>&1 || { echo 'Python 3 is required for DXF QA.' >&2; exit 2; }
TERRAVEX_PATCH_DIR="$PATCH_DIR" node "$QA_DIR/test-architectural-geometry-master-v172.cjs"
python3 "$QA_DIR/test-dxf-roundtrip-v172.py"
