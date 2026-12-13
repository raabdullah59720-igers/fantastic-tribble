#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cd "$ROOT"
for file in PATCH/*.js QA/*.js; do node --check "$file"; done
node QA/test-discipline-detailing-v170.js
TVX_EXPORT_FIXTURE_DIR="$TMP" node QA/test-cad-master-v171.js
python3 QA/test-dxf-r2000-v171.py "$TMP"
printf '\nPASS: v171 consolidated CAD QA pipeline completed.\n'
