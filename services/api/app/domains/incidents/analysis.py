"""Pure incident CSV validation and analysis functions."""

from __future__ import annotations

import csv
import io
from collections import Counter
from typing import TextIO

import sys
from pathlib import Path

_REPO_ROOT = Path(__file__).resolve().parents[5]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))
from packages.shared.incident_validation import (
    INVALID_RULE_LABELS, REQUIRED_HEADERS, VALID_CATEGORIES, VALID_LOCATIONS,
    VALID_STATUSES, is_valid_date as _is_valid_date, validation_errors as _validation_errors,
)

class CSVFormatError(ValueError):
    """Raised when a file cannot be interpreted as an incidents CSV."""


def analyze_incidents(source: TextIO, source_file: str = "") -> dict:
    """Validate a UTF-8 incidents CSV and return aggregate metrics."""
    try:
        reader = csv.DictReader(source)
        fieldnames = reader.fieldnames
        if fieldnames is None:
            raise CSVFormatError("The CSV is empty or has no header row.")

        normalized_headers = tuple(header.lstrip("\ufeff").strip() for header in fieldnames)
        if normalized_headers != fieldnames:
            reader.fieldnames = list(normalized_headers)
        missing_headers = [header for header in REQUIRED_HEADERS if header not in normalized_headers]
        if missing_headers:
            raise CSVFormatError(
                "Missing required CSV columns: " + ", ".join(missing_headers)
            )

        total_records = 0
        valid_records = 0
        invalid_records = 0
        invalid_breakdown: Counter[str] = Counter()
        category_counts: Counter[str] = Counter()
        status_counts: Counter[str] = Counter()
        score_counts: Counter[int] = Counter()
        seen_incident_ids: set[str] = set()

        for row in reader:
            total_records += 1
            errors = _validation_errors(row)
            incident_id = str(row.get("incident_id") or "").strip()
            if incident_id and incident_id in seen_incident_ids:
                errors.append("duplicate_incident_id")
            if incident_id:
                seen_incident_ids.add(incident_id)

            if errors:
                invalid_records += 1
                invalid_breakdown.update(set(errors))
                continue

            valid_records += 1
            category_counts[str(row["category"]).strip()] += 1
            status = str(row["status"]).strip()
            status_counts[status] += 1
            if status == "CLOSED":
                score_counts[int(str(row["satisfaction_score"]).strip())] += 1
    except UnicodeError as exc:
        raise CSVFormatError("The CSV must use UTF-8 encoding.") from exc
    except csv.Error as exc:
        raise CSVFormatError("The CSV could not be parsed. Check its format and try again.") from exc

    if total_records == 0:
        raise CSVFormatError("The CSV contains no incident records.")

    category_breakdown = {
        category: {
            "count": category_counts[category],
            "percentage": round(category_counts[category] / valid_records * 100, 1)
            if valid_records
            else 0.0,
        }
        for category in VALID_CATEGORIES
    }
    status_breakdown = {
        status: {
            "count": status_counts[status],
            "percentage": round(status_counts[status] / valid_records * 100, 1)
            if valid_records
            else 0.0,
        }
        for status in VALID_STATUSES
    }
    distribution = {score: score_counts[score] for score in range(1, 6)}
    scored_cases = sum(distribution.values())
    average_score = (
        round(sum(score * count for score, count in distribution.items()) / scored_cases, 2)
        if scored_cases
        else 0.0
    )

    return {
        "source_file": source_file,
        "total_records": total_records,
        "valid_records": valid_records,
        "invalid_records": invalid_records,
        "invalid_breakdown": {
            rule: invalid_breakdown[rule]
            for rule in INVALID_RULE_LABELS
            if invalid_breakdown[rule]
        },
        "category_breakdown": category_breakdown,
        "status_breakdown": status_breakdown,
        "satisfaction": {
            "scored_cases": scored_cases,
            "closed_cases": status_counts["CLOSED"],
            "average_score": average_score,
            "distribution": distribution,
        },
    }


def result_rows(summary: dict) -> list[dict[str, str | int | float]]:
    """Flatten an analysis summary into spreadsheet-friendly metric rows."""
    rows: list[dict[str, str | int | float]] = [
        {"metric": "total_records", "value": summary["total_records"], "percentage": ""},
        {"metric": "valid_records", "value": summary["valid_records"], "percentage": ""},
        {"metric": "invalid_records", "value": summary["invalid_records"], "percentage": ""},
    ]
    rows.extend(
        {"metric": f"invalid.{rule}", "value": value, "percentage": ""}
        for rule, value in summary["invalid_breakdown"].items()
    )
    rows.extend(
        {"metric": f"category.{name}", "value": item["count"], "percentage": item["percentage"]}
        for name, item in summary["category_breakdown"].items()
    )
    rows.extend(
        {"metric": f"status.{name}", "value": item["count"], "percentage": item["percentage"]}
        for name, item in summary["status_breakdown"].items()
    )
    rows.extend(
        (
            {
                "metric": "satisfaction.scored_cases",
                "value": summary["satisfaction"]["scored_cases"],
                "percentage": "",
            },
            {
                "metric": "satisfaction.closed_cases",
                "value": summary["satisfaction"]["closed_cases"],
                "percentage": "",
            },
            {
                "metric": "satisfaction.average_score",
                "value": summary["satisfaction"]["average_score"],
                "percentage": "",
            },
        )
    )
    rows.extend(
        {
            "metric": f"satisfaction.score_{score}",
            "value": count,
            "percentage": "",
        }
        for score, count in summary["satisfaction"]["distribution"].items()
    )
    return rows


def export_results_csv(summary: dict) -> str:
    """Return the flattened results as UTF-8 CSV text."""
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=("metric", "value", "percentage"))
    writer.writeheader()
    writer.writerows(result_rows(summary))
    return output.getvalue()
