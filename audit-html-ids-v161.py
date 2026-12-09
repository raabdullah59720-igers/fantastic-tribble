#!/usr/bin/env python3
"""Compare original and patched index.html IDs; usage: python audit-html-ids-v161.py ORIGINAL_INDEX PATCHED_INDEX"""
import json, re, sys
from pathlib import Path
if len(sys.argv) != 3:
    raise SystemExit('Usage: python audit-html-ids-v161.py ORIGINAL_INDEX PATCHED_INDEX')
def ids(path):
    return re.findall(r'\bid=["\']([^"\']+)', Path(path).read_text(encoding='utf-8', errors='replace'))
old, new = ids(sys.argv[1]), ids(sys.argv[2])
old_set, new_set = set(old), set(new)
duplicates = sorted({x for x in new if new.count(x) > 1})
missing = sorted(old_set - new_set)
result = {
  'originalElementIds': len(old), 'patchedElementIds': len(new),
  'originalIdsPreserved': len(old_set & new_set), 'newIdsAdded': len(new_set - old_set),
  'duplicateIds': len(duplicates), 'missingOriginalIds': missing,
  'status': 'PASS' if not duplicates and not missing else 'FAIL'
}
print(json.dumps(result, indent=2))
if result['status'] != 'PASS': raise SystemExit(1)
