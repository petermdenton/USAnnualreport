#!/usr/bin/env python3
"""Copy the static site and catalog into dist/ for any static host."""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
DIST = ROOT / "dist"
CATALOG = ROOT / "data" / "catalog.json"


def main() -> int:
    if not SITE.is_dir():
        print(f"Missing site directory: {SITE}", file=sys.stderr)
        return 1
    if not CATALOG.is_file():
        print(f"Missing catalog: {CATALOG}", file=sys.stderr)
        return 1
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SITE, DIST)
    data_dir = DIST / "data"
    data_dir.mkdir()
    shutil.copy(CATALOG, data_dir / "catalog.json")
    print(f"Built {DIST.relative_to(ROOT)}")
    print("Preview: python3 -m http.server 8000 --directory dist")
    return 0


if __name__ == "__main__":
    sys.exit(main())
