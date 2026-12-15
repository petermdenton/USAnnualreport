"""Flatten a USAnnual.report catalog to the columns in data/catalog.csv."""

from __future__ import annotations

import csv
import io
from pathlib import Path

COLUMNS = [
    "id",
    "name",
    "category",
    "frequency",
    "typical_release_months",
    "publisher_agency",
    "publisher_office",
    "legal_basis",
    "due_rule",
    "next_due",
    "due_is_statutory",
    "latest_edition",
    "latest_period",
    "latest_release_date",
    "latest_release_date_note",
    "landing_url",
    "landing_url_status",
    "pdf_url",
    "pdf_url_status",
    "unverified_fields",
    "verification_sources",
]


def _status(entry: dict, label: str) -> str:
    for check in entry["url_checks"]:
        if check["label"] == label:
            return check["status"]
    return "n/a"


def row_from_entry(entry: dict) -> dict[str, str]:
    return {
        "id": entry["id"],
        "name": entry["name"],
        "category": entry["category"],
        "frequency": entry["frequency"],
        "typical_release_months": ";".join(str(month) for month in entry["typical_release_months"]),
        "publisher_agency": entry["publisher"]["agency"],
        "publisher_office": entry["publisher"]["office"],
        "legal_basis": entry["legal_basis"]["citation"],
        "due_rule": entry["due"]["rule"],
        "next_due": entry["due"]["next_due"],
        "due_is_statutory": "true" if entry["due"]["statutory"] else "false",
        "latest_edition": entry["latest_edition"]["label"],
        "latest_period": entry["latest_edition"]["period"],
        "latest_release_date": entry["latest_edition"]["release_date"],
        "latest_release_date_note": entry["latest_edition"]["release_date_note"],
        "landing_url": entry["landing_url"],
        "landing_url_status": _status(entry, "landing_url"),
        "pdf_url": entry["pdf_url"],
        "pdf_url_status": _status(entry, "pdf_url"),
        "unverified_fields": "; ".join(entry["unverified_fields"]),
        "verification_sources": " | ".join(
            f"{item['field']}: {item['source']}" for item in entry["verification"]
        ),
    }


def render_csv(catalog: dict) -> str:
    buffer = io.StringIO(newline="")
    buffer.write(",".join(COLUMNS) + "\n")
    writer = csv.writer(buffer, lineterminator="\n", quoting=csv.QUOTE_ALL)
    for entry in catalog["entries"]:
        row = row_from_entry(entry)
        writer.writerow([row[column] for column in COLUMNS])
    return buffer.getvalue()


def write_csv(catalog: dict, path: Path) -> None:
    path.write_text(render_csv(catalog), encoding="utf-8")
