#!/usr/bin/env python3
"""Validate generated TerraVex v171 R2000 DXF fixtures with ezdxf 1.4.4."""
from __future__ import annotations
import argparse
from pathlib import Path
import math
import sys
import ezdxf


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("fixture_dir", type=Path)
    args = parser.parse_args()
    files = sorted(p for p in args.fixture_dir.glob("*.dxf") if not p.name.endswith(".roundtrip.dxf"))
    if not files:
        print("FAIL: no generated DXF fixtures found", file=sys.stderr)
        return 2
    parsed = 0
    dimensions = 0
    failures: list[str] = []
    for src in files:
        try:
            raw = src.read_text(encoding="utf-8", errors="replace")
            if "NaN" in raw or "Infinity" in raw:
                raise AssertionError("non-finite coordinate token found")
            doc = ezdxf.readfile(src)
            if doc.dxfversion != "AC1015":
                raise AssertionError(f"expected AC1015, got {doc.dxfversion}")
            if int(doc.header.get("$INSUNITS", 0)) != 4:
                raise AssertionError("$INSUNITS is not millimetres (4)")
            msp = doc.modelspace()
            if not len(msp):
                raise AssertionError("empty model space")
            dim_count = sum(1 for ent in msp if ent.dxftype() == "DIMENSION")
            dimensions += dim_count
            # Round-trip through ezdxf, then reopen and compare entity count.
            roundtrip = src.with_name(src.name + ".roundtrip-test.dxf")
            doc.saveas(roundtrip)
            reopened = ezdxf.readfile(roundtrip)
            if reopened.dxfversion != "AC1015":
                raise AssertionError("round-trip DXF version changed")
            if int(reopened.header.get("$INSUNITS", 0)) != 4:
                raise AssertionError("round-trip INSUNITS changed")
            if len(reopened.modelspace()) != len(msp):
                raise AssertionError("round-trip entity count changed")
            roundtrip.unlink(missing_ok=True)
            parsed += 1
        except Exception as exc:  # keep all fixture failures visible
            failures.append(f"{src.name}: {exc}")
    print(f"DXF_FIXTURES={len(files)} PARSED_AND_ROUNDTRIPPED={parsed} DIMENSION_ENTITIES={dimensions} FAILED={len(failures)}")
    for failure in failures:
        print("FAIL", failure)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
