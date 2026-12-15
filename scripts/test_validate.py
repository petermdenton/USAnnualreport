#!/usr/bin/env python3
"""Rejection tests for the catalog validator. Run from the repository root."""

from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import validate_catalog as validator  # noqa: E402


class ValidateCatalogTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.catalog = json.loads(validator.CATALOG_PATH.read_text(encoding="utf-8"))
        cls.schema = json.loads(validator.SCHEMA_PATH.read_text(encoding="utf-8"))
        cls.csv_text = validator.CSV_PATH.read_text(encoding="utf-8")

    def errors_for(self, catalog: dict, csv_text: str | None = None) -> list[str]:
        return validator.collect_errors(catalog, csv_text if csv_text is not None else self.csv_text, self.schema)

    def test_real_catalog_passes(self) -> None:
        self.assertEqual(self.errors_for(self.catalog), [])

    def test_export_matches_committed_csv(self) -> None:
        from catalog_csv import render_csv

        self.assertEqual(render_csv(self.catalog), self.csv_text)

    def test_rejects_non_gov_source(self) -> None:
        catalog = copy.deepcopy(self.catalog)
        catalog["entries"][0]["verification"][0]["source"] = "https://en.wikipedia.org/wiki/United_States_budget"
        errors = self.errors_for(catalog)
        self.assertTrue(any(".gov" in error for error in errors))

    def test_rejects_entry_count_mismatch(self) -> None:
        catalog = copy.deepcopy(self.catalog)
        catalog["entry_count"] = 1
        errors = self.errors_for(catalog)
        self.assertTrue(any("entry_count" in error for error in errors))

    def test_rejects_duplicate_id(self) -> None:
        catalog = copy.deepcopy(self.catalog)
        catalog["entries"][1]["id"] = catalog["entries"][0]["id"]
        errors = self.errors_for(catalog)
        self.assertTrue(any("duplicate id" in error for error in errors))

    def test_rejects_unknown_category(self) -> None:
        catalog = copy.deepcopy(self.catalog)
        catalog["entries"][0]["category"] = "not-a-category"
        errors = self.errors_for(catalog)
        self.assertTrue(any("not listed in categories" in error for error in errors))

    def test_rejects_missing_required_field(self) -> None:
        catalog = copy.deepcopy(self.catalog)
        del catalog["entries"][0]["name"]
        errors = self.errors_for(catalog)
        self.assertTrue(any("name" in error for error in errors))

    def test_rejects_csv_drift(self) -> None:
        catalog = copy.deepcopy(self.catalog)
        catalog["entries"][0]["name"] = "Renamed without updating the CSV"
        errors = self.errors_for(catalog)
        self.assertTrue(any("catalog.csv" in error for error in errors))

    def test_rejects_unverified_value_without_a_flag(self) -> None:
        catalog = copy.deepcopy(self.catalog)
        catalog["entries"][0]["pdf_url"] = "unverified"
        catalog["entries"][0]["url_checks"] = [
            check
            for check in catalog["entries"][0]["url_checks"]
            if check["label"] != "pdf_url"
        ]
        errors = self.errors_for(catalog)
        self.assertTrue(any("unverified_fields is empty" in error for error in errors))


if __name__ == "__main__":
    unittest.main()
