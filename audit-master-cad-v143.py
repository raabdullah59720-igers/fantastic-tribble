#!/usr/bin/env python3
"""Optional independent DXF parser/audit for a TERRAVEX v143 master drawing.
Requires: pip install ezdxf
Usage: python audit-master-cad-v143.py path/to/00-MASTER-CAD-2D-PLAN-AND-3D-MASSING-R12-METRES.dxf
"""
import json, sys
from pathlib import Path
try:
    import ezdxf
except ImportError:
    raise SystemExit("Missing optional QA dependency. Install with: python -m pip install ezdxf")
if len(sys.argv) != 2:
    raise SystemExit("Usage: python audit-master-cad-v143.py <master.dxf>")
p = Path(sys.argv[1])
doc = ezdxf.readfile(p)
audit = doc.audit()
msp = doc.modelspace()
from collections import Counter
counts = Counter(e.dxftype() for e in msp)
layers = {layer.dxf.name for layer in doc.layers}
result = {
    "file": str(p),
    "bytes": p.stat().st_size,
    "dxf_version": doc.dxfversion,
    "insunits": doc.header.get("$INSUNITS"),
    "modelspace_entities": len(msp),
    "entity_types": dict(counts),
    "layer_count": len(layers),
    "has_plan_layers": any(n.startswith("P2D_") for n in layers),
    "has_massing_layers": any(n.startswith("M3D_") for n in layers),
    "audit_errors": len(audit.errors),
    "audit_fixes": len(audit.fixes),
}
print(json.dumps(result, indent=2))
valid = (doc.dxfversion == "AC1009" and doc.header.get("$INSUNITS") == 6
         and counts.get("3DFACE", 0) > 0 and result["has_plan_layers"]
         and result["has_massing_layers"] and not audit.errors and not audit.fixes)
raise SystemExit(0 if valid else 2)
