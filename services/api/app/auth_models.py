"""Authentication, user, and profile schemas."""

from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Role(str, Enum):
    ADMIN = "admin"
    MANAGER = "manager"
    USER = "user"


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


def validate_email(value: str) -> str:
    email = value.strip().casefold()
    if len(email) > 254 or email.count("@") != 1 or any(c.isspace() for c in email):
        raise ValueError("Invalid email address")
    local, domain = email.split("@")
    if not local or not domain or "." not in domain:
        raise ValueError("Invalid email address")
    return email


def validate_password(value: str) -> str:
    try:
        encoded = value.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise ValueError("Password must be valid UTF-8") from exc
    if not 1 <= len(encoded) <= 72 or b"\0" in encoded:
        raise ValueError("Password must contain 1 to 72 UTF-8 bytes without NUL")
    return value


class ProfileFields(StrictModel):
    name: str | None = Field(default=None, max_length=200)
    phone: str | None = Field(default=None, max_length=100)
    address: str | None = Field(default=None, max_length=500)


class UserCreate(ProfileFields):
    email: str
    password: str

    _email = field_validator("email")(validate_email)
    _password = field_validator("password")(validate_password)


class UserUpdate(StrictModel):
    email: str | None = None
    password: str | None = None
    role: Role | None = None
    is_active: bool | None = None

    @field_validator("email")
    @classmethod
    def check_email(cls, value: str | None) -> str | None:
        return validate_email(value) if value is not None else None

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str | None) -> str | None:
        return validate_password(value) if value is not None else None


class Login(StrictModel):
    email: str
    password: str

    _email = field_validator("email")(validate_email)
    _password = field_validator("password")(validate_password)


class User(BaseModel):
    id: str
    email: str
    is_active: bool
    role: Role
    created_at: datetime


class StoredUser(User):
    hashed_password: str
    password_version: str = ""
    reset_token_hash: str | None = None


class ForgotPassword(StrictModel):
    email: str

    _email = field_validator("email")(validate_email)


class ResetPassword(StrictModel):
    token: str = Field(max_length=4096)
    new_password: str

    _password = field_validator("new_password")(validate_password)


class ChangePassword(StrictModel):
    current_password: str
    new_password: str

    _current_password = field_validator("current_password")(validate_password)
    _new_password = field_validator("new_password")(validate_password)


class Profile(ProfileFields):
    id: str
    user_id: str


class UserWithProfile(User):
    profile: Profile


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
