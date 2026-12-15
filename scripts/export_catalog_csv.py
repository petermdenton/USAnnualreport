#!/usr/bin/env python3
"""Regenerate data/catalog.csv from data/catalog.json."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from catalog_csv import write_csv

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "data" / "catalog.json"
CSV_PATH = ROOT / "data" / "catalog.csv"


def main() -> int:
    try:
        catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Could not read {CATALOG_PATH}: {exc}", file=sys.stderr)
        return 1
    if not isinstance(catalog.get("entries"), list):
        print("catalog.json has no entries array", file=sys.stderr)
        return 1
    write_csv(catalog, CSV_PATH)
    print(f"Wrote {CSV_PATH.relative_to(ROOT)} ({len(catalog['entries'])} rows)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
