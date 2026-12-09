#!/usr/bin/env python3
"""Independent DXF integrity check. Requires: pip install ezdxf"""
import json, sys
from pathlib import Path
import ezdxf

p=Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).with_name('georef-test-v161.dxf'))
doc=ezdxf.readfile(p)
msp=doc.modelspace()
errors=[]
for idx, entity in enumerate(msp):
    if entity.dxftype() in {'LINE','LWPOLYLINE','POLYLINE','3DFACE','CIRCLE','ARC','POINT','SOLID'}:
        try:
            color=entity.dxf.get('true_color', None)
            if color is not None and not isinstance(color, int):
                errors.append(f'entity {idx}: invalid true_color {color!r}')
        except Exception as exc:
            errors.append(f'entity {idx}: {exc}')
if errors:
    raise SystemExit('\n'.join(errors))
report={
  'status':'PASS',
  'parser':'ezdxf '+ezdxf.__version__,
  'file':p.name,
  'modelspaceEntities':len(msp),
  'layerCount':len(doc.layers),
  'insunits':doc.header.get('$INSUNITS'),
  'extmin':list(doc.header.get('$EXTMIN')) if doc.header.get('$EXTMIN') is not None else None,
  'extmax':list(doc.header.get('$EXTMAX')) if doc.header.get('$EXTMAX') is not None else None,
  'errors':0
}
print(json.dumps(report,indent=2))
