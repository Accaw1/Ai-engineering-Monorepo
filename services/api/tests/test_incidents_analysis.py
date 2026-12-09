"""Tests for incident validation and the canonical sample metrics."""

from __future__ import annotations

import io
import importlib.util
import contextlib
import argparse
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import patch

from app.domains.incidents.analysis import (
    CSVFormatError,
    analyze_incidents,
    export_results_csv,
)

FIXTURE = Path(__file__).resolve().parents[3] / "scripts" / "incidents-brasaland.csv"


class IncidentAnalysisTests(unittest.TestCase):
    def test_canonical_sample_matches_briefing(self) -> None:
        with FIXTURE.open("r", encoding="utf-8", newline="") as source:
            summary = analyze_incidents(source, source_file=FIXTURE.name)

        self.assertEqual(summary["total_records"], 100)
        self.assertEqual(summary["valid_records"], 96)
        self.assertEqual(summary["invalid_records"], 4)
        self.assertEqual(
            summary["invalid_breakdown"],
            {
                "missing_location_id": 1,
                "invalid_category": 1,
                "invalid_description": 1,
                "closed_missing_score": 1,
            },
        )
        self.assertEqual(
            {key: item["count"] for key, item in summary["category_breakdown"].items()},
            {
                "CUSTOMER_COMPLAINT": 29,
                "EQUIPMENT": 17,
                "SUPPLY": 22,
                "FOOD_QUALITY": 19,
                "STAFF": 9,
            },
        )
        self.assertEqual(
            {key: item["count"] for key, item in summary["status_breakdown"].items()},
            {"OPEN": 32, "CLOSED": 50, "DISCARDED": 14},
        )
        self.assertEqual(summary["satisfaction"]["scored_cases"], 50)
        self.assertEqual(summary["satisfaction"]["average_score"], 3.46)
        self.assertEqual(
            summary["satisfaction"]["distribution"],
            {1: 4, 2: 6, 3: 12, 4: 19, 5: 9},
        )

    def test_multiple_invalid_rules_are_counted_on_one_record(self) -> None:
        source = io.StringIO(
            "incident_id,date,location_id,category,description,status,"
            "customer_id,satisfaction_score,reporter_id\n"
            ",bad,,,x,CLOSED,,,,\n"
        )

        summary = analyze_incidents(source)

        self.assertEqual(summary["total_records"], 1)
        self.assertEqual(summary["invalid_records"], 1)
        self.assertEqual(summary["invalid_breakdown"]["invalid_date"], 1)
        self.assertEqual(summary["invalid_breakdown"]["invalid_category"], 1)
        self.assertEqual(summary["invalid_breakdown"]["closed_missing_score"], 1)

    def test_score_outside_allowed_range_is_invalid(self) -> None:
        source = io.StringIO(
            "incident_id,date,location_id,category,description,status,"
            "customer_id,satisfaction_score,reporter_id\n"
            "BRS-000001,2024-01-01,COL-01,STAFF,Valid description,CLOSED,,6,MGR-01\n"
        )

        summary = analyze_incidents(source)

        self.assertEqual(summary["valid_records"], 0)
        self.assertEqual(summary["invalid_records"], 1)
        self.assertEqual(summary["invalid_breakdown"]["invalid_score"], 1)

    def test_date_must_use_exact_iso_calendar_format(self) -> None:
        source = io.StringIO(
            "incident_id,date,location_id,category,description,status,"
            "customer_id,satisfaction_score,reporter_id\n"
            "BRS-000001,2024-1-1,COL-01,STAFF,Valid description,OPEN,,5,MGR-01\n"
        )

        summary = analyze_incidents(source)

        self.assertEqual(summary["invalid_records"], 1)
        self.assertEqual(summary["invalid_breakdown"]["invalid_date"], 1)

    def test_empty_data_and_missing_headers_are_rejected(self) -> None:
        with self.assertRaisesRegex(CSVFormatError, "no incident records"):
            analyze_incidents(
                io.StringIO(
                    "incident_id,date,location_id,category,description,status,"
                    "customer_id,satisfaction_score,reporter_id\n"
                )
            )
        with self.assertRaisesRegex(CSVFormatError, "Missing required CSV columns"):
            analyze_incidents(io.StringIO("incident_id,status\n"))

    def test_export_has_one_row_per_metric(self) -> None:
        with FIXTURE.open("r", encoding="utf-8", newline="") as source:
            summary = analyze_incidents(source)

        exported = export_results_csv(summary)

        self.assertTrue(exported.startswith("metric,value,percentage"))
        self.assertIn("invalid_records,4,", exported)
        self.assertIn("category.CUSTOMER_COMPLAINT,29,30.2", exported)
        self.assertIn("satisfaction.average_score,3.46,", exported)

    def test_script_reports_export_write_failure_without_traceback(self) -> None:
        script = FIXTURE.parent / "analyze.py"
        spec = importlib.util.spec_from_file_location("incident_cli", script)
        self.assertIsNotNone(spec)
        module = importlib.util.module_from_spec(spec)
        with patch.object(sys, "dont_write_bytecode", True):
            spec.loader.exec_module(module)
        errors = io.StringIO()
        with patch.object(module, "parse_args", return_value=argparse.Namespace(csv_path=FIXTURE)), \
                patch.object(module, "print_summary"), patch("builtins.input", return_value="y"), \
                patch.object(Path, "write_text", side_effect=OSError("private path")), \
                contextlib.redirect_stderr(errors):
            self.assertEqual(module.main(), 1)
        self.assertIn("Could not write", errors.getvalue())
        self.assertNotIn("private path", errors.getvalue())

    def test_data_cleaner_reports_csv_parser_failure_without_input_details(self) -> None:
        script = FIXTURE.parents[1] / "skills" / "data-analysis" / "scripts" / "pandas_clean.py"
        spec = importlib.util.spec_from_file_location("pandas_clean", script)
        self.assertIsNotNone(spec)
        module = importlib.util.module_from_spec(spec)
        with patch.object(sys, "dont_write_bytecode", True):
            spec.loader.exec_module(module)
        pandas = types.ModuleType("pandas")
        pandas.errors = types.SimpleNamespace(EmptyDataError=ValueError, ParserError=RuntimeError)
        pandas.read_csv = lambda _: (_ for _ in ()).throw(RuntimeError("private CSV content"))
        errors = io.StringIO()
        with patch.dict(sys.modules, {"pandas": pandas}), contextlib.redirect_stderr(errors):
            self.assertEqual(module.main(), 1)
        self.assertIn("valid, non-empty UTF-8 CSV", errors.getvalue())
        self.assertNotIn("private", errors.getvalue())


if __name__ == "__main__":
    unittest.main()
