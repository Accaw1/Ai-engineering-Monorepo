"""Incident analysis state and transport-independent operations."""

from __future__ import annotations

import io
from pathlib import Path
from threading import Lock
from typing import BinaryIO

from .analysis import CSVFormatError, analyze_incidents, export_results_csv


class MissingAnalysisError(RuntimeError):
    """Raised when no upload has been analyzed in this process."""


class IncidentAnalysisStore:
    """Retain each user's latest aggregate result and its CSV export."""

    def __init__(self) -> None:
        self._summaries: dict[str, dict] = {}
        self._lock = Lock()

    def analyze(self, user_id: str, file: BinaryIO, source_file: str) -> dict:
        text = io.TextIOWrapper(file, encoding="utf-8-sig", newline="")
        try:
            summary = analyze_incidents(text, source_file=Path(source_file).name)
        finally:
            text.detach()

        with self._lock:
            self._summaries[user_id] = summary
        return summary

    def summary(self, user_id: str) -> dict:
        with self._lock:
            if user_id not in self._summaries:
                raise MissingAnalysisError(
                    "No incident analysis is available. Upload a CSV first."
                )
            return dict(self._summaries[user_id])

    def export_csv(self, user_id: str) -> str:
        return export_results_csv(self.summary(user_id))

    def remove(self, user_id: str) -> None:
        with self._lock:
            self._summaries.pop(user_id, None)


analysis_store = IncidentAnalysisStore()
