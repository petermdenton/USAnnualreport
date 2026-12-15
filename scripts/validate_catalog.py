#!/usr/bin/env python3
"""Validate data/catalog.json and check that data/catalog.csv matches it."""

from __future__ import annotations

import csv
import io
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit

from jsonschema import Draft202012Validator
from jsonschema.exceptions import SchemaError

from catalog_csv import COLUMNS, row_from_entry

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "data" / "catalog.json"
SCHEMA_PATH = ROOT / "data" / "catalog.schema.json"
CSV_PATH = ROOT / "data" / "catalog.csv"

URL_FIELDS = ("landing_url", "pdf_url")


def format_error(error) -> str:
    location = "/".join(str(part) for part in error.absolute_path) or "(catalog)"
    return f"{location}: {error.message}"


def official_url_error(url: str) -> str | None:
    """Return an error if url is not an https URL on a .gov host."""
    stripped = url.strip()
    parsed = urlsplit(stripped)
    if parsed.scheme != "https":
        return f"{url} must use https"
    if parsed.username or parsed.password:
        return f"{url} must not include a username or password"
    host = (parsed.hostname or "").lower().rstrip(".")
    if host != "gov" and not host.endswith(".gov"):
        return (
            f"{url} is not an official .gov source "
            "(govinfo.gov and congress.gov are .gov hosts)"
        )
    return None


def _is_url(value: object) -> bool:
    return isinstance(value, str) and value.strip().lower().startswith(("https://", "http://"))


def content_urls(entry: dict) -> list[tuple[str, str]]:
    """Return (path, url) for every URL value on an entry."""
    found: list[tuple[str, str]] = []
    for field in URL_FIELDS:
        value = entry[field]
        if _is_url(value):
            found.append((field, value))
    for key, value in entry["alt_urls"].items():
        if _is_url(value):
            found.append((f"alt_urls/{key}", value))
    for index, example in enumerate(entry["examples"]):
        for field in URL_FIELDS:
            value = example[field]
            if _is_url(value):
                found.append((f"examples/{index}/{field}", value))
    return found


def _has_exact_unverified(value: object) -> bool:
    if value == "unverified":
        return True
    if isinstance(value, dict):
        return any(_has_exact_unverified(item) for item in value.values())
    if isinstance(value, list):
        return any(_has_exact_unverified(item) for item in value)
    return False


def cross_check(catalog: dict) -> list[str]:
    errors: list[str] = []
    entries = catalog["entries"]
    if catalog["entry_count"] != len(entries):
        errors.append(
            f"entry_count is {catalog['entry_count']} but entries has {len(entries)} items"
        )

    categories = set(catalog["categories"])
    seen: set[str] = set()
    for index, entry in enumerate(entries):
        entry_id = entry["id"]
        where = f"entries/{index} ({entry_id})"
        if entry_id in seen:
            errors.append(f"{where}: duplicate id {entry_id}")
        seen.add(entry_id)
        if entry["category"] not in categories:
            errors.append(
                f"{where}: category {entry['category']} is not listed in categories"
            )
        if _has_exact_unverified(entry) and not entry["unverified_fields"]:
            errors.append(
                f"{where}: a value is the exact string unverified "
                "but unverified_fields is empty"
            )

        for item_index, item in enumerate(entry["verification"]):
            problem = official_url_error(item["source"])
            if problem:
                errors.append(f"{where}/verification/{item_index}/source: {problem}")

        referenced = content_urls(entry)
        for path, url in referenced:
            problem = official_url_error(url)
            if problem:
                errors.append(f"{where}/{path}: {problem}")

        checked = [item["url"] for item in entry["url_checks"]]
        for check_index, url in enumerate(checked):
            problem = official_url_error(url)
            if problem:
                errors.append(f"{where}/url_checks/{check_index}/url: {problem}")

        referenced_urls = [url for _, url in referenced]
        missing = [url for url in referenced_urls if url not in checked]
        extra = [url for url in checked if url not in referenced_urls]
        for url in missing:
            errors.append(f"{where}: url_checks is missing {url}")
        for url in extra:
            errors.append(f"{where}: url_checks has {url} but no field uses it")

    return errors


def csv_errors(catalog: dict, csv_text: str) -> list[str]:
    errors: list[str] = []
    reader = csv.DictReader(io.StringIO(csv_text))
    if reader.fieldnames != COLUMNS:
        errors.append(
            "catalog.csv header does not match the expected columns: "
            + ", ".join(COLUMNS)
        )
        return errors

    rows = list(reader)
    expected = [row_from_entry(entry) for entry in catalog["entries"]]
    if len(rows) != len(expected):
        errors.append(
            f"catalog.csv has {len(rows)} data rows but catalog.json has {len(expected)} entries"
        )
    for index, (actual, want) in enumerate(zip(rows, expected)):
        for column in COLUMNS:
            if actual.get(column) != want[column]:
                errors.append(
                    f"catalog.csv row {index + 2} ({want['id']}) column {column} "
                    f"does not match catalog.json"
                )
    if len(rows) > len(expected):
        extra_ids = [row.get("id", "") for row in rows[len(expected) :]]
        errors.append("catalog.csv has extra rows: " + ", ".join(extra_ids))
    return errors


def collect_errors(catalog: dict, csv_text: str, schema: dict) -> list[str]:
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema, format_checker=Draft202012Validator.FORMAT_CHECKER)
    schema_errors = [format_error(error) for error in validator.iter_errors(catalog)]
    if schema_errors:
        return schema_errors
    return cross_check(catalog) + csv_errors(catalog, csv_text)


def main() -> int:
    try:
        catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
        schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
        csv_text = CSV_PATH.read_text(encoding="utf-8")
    except OSError as exc:
        print(f"Could not read catalog files: {exc}", file=sys.stderr)
        return 1
    except json.JSONDecodeError as exc:
        print(f"Catalog JSON is not valid: {exc}", file=sys.stderr)
        return 1

    try:
        errors = collect_errors(catalog, csv_text, schema)
    except SchemaError as exc:
        print(f"catalog.schema.json is not a valid JSON Schema: {exc}", file=sys.stderr)
        return 1

    if errors:
        print(f"{len(errors)} catalog error(s):", file=sys.stderr)
        for error in errors:
            print(f"- {error}", file=sys.stderr)
        return 1

    print(f"OK: {len(catalog['entries'])} catalog entries match the schema and catalog.csv")
    return 0


if __name__ == "__main__":
    sys.exit(main())
