#!/usr/bin/env bash
set -euo pipefail
if [[ $# -lt 2 ]]; then
  echo "Usage: $0 <app-root> <baseline-zip> [runtime-output-dir]" >&2
  exit 2
fi
APP_ROOT=$(cd "$1" && pwd)
BASELINE_ZIP=$(cd "$(dirname "$2")" && pwd)/$(basename "$2")
OUT_DIR=${3:-"$PWD/tvx-v160-qa-output"}
mkdir -p "$OUT_DIR"
export TVX_ROOT="$APP_ROOT" TVX_OUT_DIR="$OUT_DIR"
node --check "$APP_ROOT/engineering-live-model-sync-v160.js"
node --check "$APP_ROOT/engineering-output-command-center-v143.js"
node "$(dirname "$0")/tests/test-live-engineering-model-sync-v160.cjs"
node "$(dirname "$0")/tests/test-output-command-center-v160.cjs"
node "$(dirname "$0")/tests/test-field-design-bridge-v160.cjs"
node "$(dirname "$0")/tests/test-field-construction-sheets-v158.cjs"
node "$(dirname "$0")/tests/test-field-detail-expansion-v158.1.cjs"
node "$(dirname "$0")/tests/test-field-execution-bridge-integration-v159.cjs"
node "$(dirname "$0")/tests/test-field-package-runtime-v160.cjs" | tee "$OUT_DIR/full-package-runtime.log"
ZIP_PATH=$(python - "$OUT_DIR/full-package-runtime.log" <<'PY'
import json,sys
s=open(sys.argv[1],encoding='utf-8').read()
start=s.find('{')
while start>=0:
    try:
        obj=json.loads(s[start:])
        if obj.get('zipPath'):
            print(obj['zipPath']); break
    except Exception:
        pass
    start=s.find('{',start+1)
else:
    raise SystemExit('Runtime test did not report a ZIP path')
PY
)
python "$(dirname "$0")/tests/test-source-preservation-v160.py" "$BASELINE_ZIP" "$APP_ROOT"
python "$(dirname "$0")/tests/test-master-dxf-overlay-v160.py" "$ZIP_PATH"
echo "QA PASS. Runtime package: $ZIP_PATH"
