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
    """Retain only the latest aggregate result and its CSV export."""

    def __init__(self) -> None:
        self._summary: dict | None = None
        self._lock = Lock()

    def analyze(self, file: BinaryIO, source_file: str) -> dict:
        text = io.TextIOWrapper(file, encoding="utf-8-sig", newline="")
        try:
            summary = analyze_incidents(text, source_file=Path(source_file).name)
        finally:
            text.detach()

        with self._lock:
            self._summary = summary
        return summary

    def summary(self) -> dict:
        with self._lock:
            if self._summary is None:
                raise MissingAnalysisError(
                    "No incident analysis is available. Upload a CSV first."
                )
            return dict(self._summary)

    def export_csv(self) -> str:
        return export_results_csv(self.summary())


analysis_store = IncidentAnalysisStore()
