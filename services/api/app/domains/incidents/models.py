"""Validated Brasaland incident records and company vocabularies."""
from datetime import datetime, timezone
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

IncidentStatus = Literal["open", "in_progress", "resolved", "discarded"]
IncidentOrigin = Literal["customer", "branch", "internal"]
IncidentCategory = Literal["equipment_failure", "supply_issue", "customer_complaint", "staff_issue", "facility_issue", "pos_system", "delivery_issue", "other"]
BRANCHES = {
    "central": "Central (Medellín / Miami)", "medellin_centro": "Medellín Centro",
    "medellin_laureles": "Medellín Laureles", "medellin_envigado": "Medellín Envigado",
    "medellin_bello": "Medellín Bello", "medellin_itagui": "Medellín Itagüí",
    "bogota_chapinero": "Bogotá Chapinero", "bogota_usaquen": "Bogotá Usaquén",
    "cali_granada": "Cali Granada", "barranquilla_norte": "Barranquilla Norte",
    "miami_doral": "Miami Doral", "miami_hialeah": "Miami Hialeah",
    "miami_kendall": "Miami Kendall", "orlando_international": "Orlando International Drive",
    "fort_lauderdale": "Fort Lauderdale",
}
CATEGORIES = ("equipment_failure", "supply_issue", "customer_complaint", "staff_issue", "facility_issue", "pos_system", "delivery_issue", "other")
STATUSES = ("open", "in_progress", "resolved", "discarded")
ORIGINS = ("customer", "branch", "internal")

def utc_now() -> datetime:
    return datetime.now(timezone.utc)

class IncidentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=10000)
    category: IncidentCategory
    status: IncidentStatus = "open"
    origin: IncidentOrigin
    branch: str

    @field_validator("title", "description")
    @classmethod
    def require_nonblank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("This field is required.")
        return value

    @field_validator("branch")
    @classmethod
    def require_known_branch(cls, value: str) -> str:
        if value not in BRANCHES:
            raise ValueError("Choose a valid branch.")
        return value

class Incident(IncidentCreate):
    id: str
    created_at: datetime
    updated_at: datetime
