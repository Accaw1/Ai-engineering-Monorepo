"""Shared validation rules for Brasaland's legacy incident CSV."""
from __future__ import annotations

import re
from datetime import datetime

INCIDENT_ID_PATTERN = re.compile(r"^BRS-\d{6}$")
CUSTOMER_ID_PATTERN = re.compile(r"^CLI-\d{6}$")
REPORTER_ID_PATTERN = re.compile(r"^MGR-\d{2}$")
REQUIRED_HEADERS = ("incident_id", "date", "location_id", "category", "description", "status", "customer_id", "satisfaction_score", "reporter_id")
VALID_LOCATIONS = tuple(f"COL-{number:02d}" for number in range(1, 11)) + tuple(f"FLA-{number:02d}" for number in range(1, 5))
VALID_CATEGORIES = ("CUSTOMER_COMPLAINT", "EQUIPMENT", "SUPPLY", "FOOD_QUALITY", "STAFF")
VALID_STATUSES = ("OPEN", "CLOSED", "DISCARDED")
INVALID_RULE_LABELS = {
    "missing_incident_id": "Missing incident_id", "invalid_incident_id": "Invalid incident_id format",
    "invalid_date": "Invalid or missing date", "missing_location_id": "Missing or invalid location_id",
    "invalid_category": "Invalid or missing category", "invalid_description": "Empty or too-short description",
    "invalid_status": "Invalid or missing status", "closed_missing_score": "Closed case, no score",
    "invalid_score": "Satisfaction score out of range or invalid", "missing_reporter_id": "Missing reporter_id",
    "invalid_reporter_id": "Invalid reporter_id format", "invalid_customer_id": "Invalid customer_id format",
    "duplicate_incident_id": "Duplicate incident_id", "malformed_row": "Malformed CSV row",
}


def is_valid_date(value: str) -> bool:
    try:
        parsed = datetime.strptime(value, "%Y-%m-%d")
    except ValueError:
        return False
    return parsed.strftime("%Y-%m-%d") == value


def validation_errors(row: dict) -> list[str]:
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
    if not date or not is_valid_date(date):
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
