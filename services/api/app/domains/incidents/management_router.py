"""Incident CRUD, lifecycle, and summary endpoints."""
from collections import Counter
import logging
from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError
from .incident_store import create_incident, get_incident, list_incidents, update_status
from .models import BRANCHES, CATEGORIES, ORIGINS, STATUSES, IncidentCreate

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/incidents", tags=["incident-management"])
TRANSITIONS = {"open": {"in_progress", "discarded"}, "in_progress": {"resolved", "discarded"}, "resolved": set(), "discarded": set()}
def _validation_response(exc: ValidationError) -> list[dict]:
    issues = []
    for error in exc.errors():
        loc = error.get("loc", ("request",)); field = str(loc[0]) if loc else "request"
        msg = "This field is required." if error["type"] == "missing" else "Enter a valid value for this field."
        issues.append({"loc": ["body", field], "msg": msg, "type": "value_error"})
    return issues


@router.post("", status_code=201)
async def create(payload: dict):
    try:
        item = IncidentCreate.model_validate(payload)
    except ValidationError as exc:
        raise HTTPException(status_code=400, detail=_validation_response(exc)) from exc
    try:
        return create_incident(item.model_dump())
    except Exception as exc:
        logger.error("Incident creation failed (%s).", type(exc).__name__)
        raise HTTPException(status_code=500, detail="The service could not complete the request. Please try again later.") from exc

@router.get("")
def list_all(status: str | None = None, origin: str | None = None, branch: str | None = None, category: str | None = None):
    filters = {"status": status, "origin": origin, "branch": branch, "category": category}
    allowed = {"status": STATUSES, "origin": ORIGINS, "branch": tuple(BRANCHES), "category": CATEGORIES}
    for key, value in filters.items():
        if value is not None and value not in allowed[key]:
            raise HTTPException(status_code=400, detail={"field": key, "message": f"Invalid {key} filter."})
    return list_incidents({key: value for key, value in filters.items() if value is not None})

@router.get("/summary")
def summary():
    items = list_incidents()
    return {"total": len(items), "by_status": {key: Counter(item.status for item in items)[key] for key in STATUSES}, "by_category": {key: Counter(item.category for item in items)[key] for key in CATEGORIES}, "by_origin": {key: Counter(item.origin for item in items)[key] for key in ORIGINS}, "by_branch": {key: Counter(item.branch for item in items)[key] for key in BRANCHES}}

@router.get("/{incident_id}")
def detail(incident_id: str):
    item = get_incident(incident_id)
    if item is None: raise HTTPException(status_code=404, detail="Incident not found.")
    return item

@router.patch("/{incident_id}/status")
async def change_status(incident_id: str, request: Request):
    current = get_incident(incident_id)
    if current is None: raise HTTPException(status_code=404, detail="Incident not found.")
    try: body = await request.json()
    except Exception as exc: raise HTTPException(status_code=400, detail={"field": "status", "message": "Choose a valid status."}) from exc
    value = body.get("status") if isinstance(body, dict) else None
    if value not in STATUSES: raise HTTPException(status_code=400, detail={"field": "status", "message": "Choose a valid status."})
    if value not in TRANSITIONS[current.status]: raise HTTPException(status_code=400, detail={"field": "status", "message": f"A {current.status} incident cannot move to {value}."})
    return update_status(incident_id, value)
