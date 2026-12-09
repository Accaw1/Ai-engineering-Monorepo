"""Pure incident CSV validation and analysis functions."""

from __future__ import annotations

import csv
import io
import re
from collections import Counter
from datetime import datetime
from typing import TextIO

INCIDENT_ID_PATTERN = re.compile(r"^BRS-\d{6}$")
CUSTOMER_ID_PATTERN = re.compile(r"^CLI-\d{6}$")
REPORTER_ID_PATTERN = re.compile(r"^MGR-\d{2}$")

REQUIRED_HEADERS = (
    "incident_id",
    "date",
    "location_id",
    "category",
    "description",
    "status",
    "customer_id",
    "satisfaction_score",
    "reporter_id",
)
VALID_LOCATIONS = tuple(f"COL-{number:02d}" for number in range(1, 11)) + tuple(
    f"FLA-{number:02d}" for number in range(1, 5)
)
VALID_CATEGORIES = (
    "CUSTOMER_COMPLAINT",
    "EQUIPMENT",
    "SUPPLY",
    "FOOD_QUALITY",
    "STAFF",
)
VALID_STATUSES = ("OPEN", "CLOSED", "DISCARDED")

INVALID_RULE_LABELS = {
    "missing_incident_id": "Missing incident_id",
    "invalid_incident_id": "Invalid incident_id format",
    "invalid_date": "Invalid or missing date",
    "missing_location_id": "Missing or invalid location_id",
    "invalid_category": "Invalid or missing category",
    "invalid_description": "Empty or too-short description",
    "invalid_status": "Invalid or missing status",
    "closed_missing_score": "Closed case, no score",
    "invalid_score": "Satisfaction score out of range or invalid",
    "missing_reporter_id": "Missing reporter_id",
    "invalid_reporter_id": "Invalid reporter_id format",
    "invalid_customer_id": "Invalid customer_id format",
    "duplicate_incident_id": "Duplicate incident_id",
    "malformed_row": "Malformed CSV row",
}


class CSVFormatError(ValueError):
    """Raised when a file cannot be interpreted as an incidents CSV."""


def _is_valid_date(value: str) -> bool:
    try:
        parsed = datetime.strptime(value, "%Y-%m-%d")
    except ValueError:
        return False
    return parsed.strftime("%Y-%m-%d") == value


def _validation_errors(row: dict[str | None, str | list[str] | None]) -> list[str]:
    errors: list[str] = []
    if None in row:
        errors.append("malformed_row")

    incident_id = str(row.get("incident_id") or "").strip()
    date = str(row.get("date") or "").strip()
    location_id = str(row.get("location_id") or "").strip()
    category = str(row.get("category") or "").strip()
    description = str(row.get("description") or "").strip()
    status = str(row.get("status") or "").strip()
    customer_id = str(row.get("customer_id") or "").strip()
    score = str(row.get("satisfaction_score") or "").strip()
    reporter_id = str(row.get("reporter_id") or "").strip()

    if not incident_id:
        errors.append("missing_incident_id")
    elif not INCIDENT_ID_PATTERN.fullmatch(incident_id):
        errors.append("invalid_incident_id")
    if not date or not _is_valid_date(date):
        errors.append("invalid_date")
    if location_id not in VALID_LOCATIONS:
        errors.append("missing_location_id")
    if category not in VALID_CATEGORIES:
        errors.append("invalid_category")
    if len(description) < 5:
        errors.append("invalid_description")
    if status not in VALID_STATUSES:
        errors.append("invalid_status")
    if status == "CLOSED" and not score:
        errors.append("closed_missing_score")
    if score:
        try:
            parsed_score = int(score)
        except ValueError:
            errors.append("invalid_score")
        else:
            if parsed_score < 1 or parsed_score > 5 or str(parsed_score) != score:
                errors.append("invalid_score")
    if not reporter_id:
        errors.append("missing_reporter_id")
    elif not REPORTER_ID_PATTERN.fullmatch(reporter_id):
        errors.append("invalid_reporter_id")
    if customer_id and not CUSTOMER_ID_PATTERN.fullmatch(customer_id):
        errors.append("invalid_customer_id")

    return list(dict.fromkeys(errors))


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
