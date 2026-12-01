"""JSON response schemas for incident analysis."""

from typing import Dict

from pydantic import BaseModel


class CountMetric(BaseModel):
    count: int
    percentage: float


class SatisfactionSummary(BaseModel):
    scored_cases: int
    closed_cases: int
    average_score: float
    distribution: Dict[int, int]


class IncidentAnalysis(BaseModel):
    source_file: str
    total_records: int
    valid_records: int
    invalid_records: int
    invalid_breakdown: Dict[str, int]
    category_breakdown: Dict[str, CountMetric]
    status_breakdown: Dict[str, CountMetric]
    satisfaction: SatisfactionSummary


class ErrorResponse(BaseModel):
    detail: str
