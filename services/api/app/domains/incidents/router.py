"""HTTP routes for incident CSV analysis."""

from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response

from ...auth_models import StoredUser
from ...auth_security import require_staff
from .analysis import CSVFormatError
from .schemas import ErrorResponse, IncidentAnalysis
from .service import MissingAnalysisError, analysis_store

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


@router.post(
    "/analyze",
    response_model=IncidentAnalysis,
    responses={400: {"model": ErrorResponse}, 415: {"model": ErrorResponse}},
)
def analyze_incidents_file(file: UploadFile = File(...), user: StoredUser = Depends(require_staff)) -> dict:
    filename = Path(file.filename or "").name
    if not filename.lower().endswith(".csv"):
        raise HTTPException(status_code=415, detail="Upload a CSV file with a .csv extension.")
    if file.size == 0:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")

    try:
        return analysis_store.analyze(user.id, file.file, filename)
    except CSVFormatError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get(
    "/results/export",
    responses={404: {"model": ErrorResponse}},
)
def export_incident_results(user: StoredUser = Depends(require_staff)) -> Response:
    try:
        contents = analysis_store.export_csv(user.id)
    except MissingAnalysisError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    return Response(
        content=contents,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="results.csv"'},
    )
