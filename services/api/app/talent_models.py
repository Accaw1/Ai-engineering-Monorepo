"""Candidate and note contracts for the internal talent pipeline."""

import re
from datetime import datetime
from enum import Enum
from urllib.parse import urlparse

from pydantic import Field, field_validator

from .auth_models import StrictModel, validate_email


class CandidateStatus(str, Enum):
    RECEIVED = "received"
    IN_PROGRESS = "in_progress"
    SELECTED = "selected"
    DISCARDED = "discarded"


class CandidateStage(str, Enum):
    PENDING = "pending"
    REVIEW = "review"
    PERSONAL_INTERVIEW = "personal_interview"
    TECHNICAL_INTERVIEW = "technical_interview"
    OFFER_PRESENTED = "offer_presented"


class CandidateInput(StrictModel):
    full_name: str
    email: str
    phone: str
    position: str
    linkedin_url: str | None = None
    cv_url: str | None = None
    experience_years: float = Field(ge=0, le=60, allow_inf_nan=False)

    @field_validator("full_name", "position")
    @classmethod
    def check_name(cls, value: str, info):
        value = value.strip()
        if not value or (info.field_name == "full_name" and len(value) < 3):
            raise ValueError("Enter a valid name or position")
        return value

    _email = field_validator("email")(validate_email)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str) -> str:
        value = value.strip()
        if not re.fullmatch(r"\+?[\d\s().-]{7,20}", value):
            raise ValueError("Enter a valid phone number")
        return value

    @field_validator("linkedin_url", "cv_url")
    @classmethod
    def check_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        parsed = urlparse(value)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            raise ValueError("Enter a valid HTTP or HTTPS URL")
        return value


class CandidatePatch(StrictModel):
    status: CandidateStatus | None = None
    stage: CandidateStage | None = None


class Candidate(CandidateInput):
    id: str
    status: CandidateStatus
    stage: CandidateStage
    notes_count: int
    applied_at: datetime
    updated_at: datetime


class NoteInput(StrictModel):
    content: str = Field(min_length=1, max_length=2000)

    @field_validator("content")
    @classmethod
    def check_content(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Note cannot be blank")
        return value


class Note(NoteInput):
    id: str
    record_id: str
    created_at: datetime
