"""TinyDB storage for users and their one-to-one profiles."""

import os
from datetime import datetime, timezone
from pathlib import Path
from threading import RLock
from uuid import uuid4

from passlib.hash import bcrypt
from tinydb import Query, TinyDB

from .auth_models import Profile, ProfileFields, Role, StoredUser, UserCreate, UserUpdate, validate_email

_lock = RLock()


class DuplicateEmailError(ValueError):
    """Raised when an email is already registered."""


def database_path() -> Path:
    configured = os.environ.get("BRASALAND_AUTH_DB")
    return Path(configured).expanduser() if configured else Path.home() / ".brasaland" / "auth.json"


def open_database() -> TinyDB:
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    return TinyDB(path, ensure_ascii=False)


def create_user(data: UserCreate) -> StoredUser:
    password_hash = bcrypt.hash(data.password)
    with _lock, open_database() as db:
        users = db.table("users")
        if users.contains(Query().email == data.email):
            raise DuplicateEmailError("Email already registered")
        user = StoredUser(
            id=str(uuid4()), email=data.email, hashed_password=password_hash,
            is_active=True, role=Role.USER, created_at=datetime.now(timezone.utc),
        )
        profile = Profile(id=str(uuid4()), user_id=user.id, name=data.name, phone=data.phone, address=data.address)
        document_id = users.insert(user.model_dump(mode="json"))
        try:
            db.table("profiles").insert(profile.model_dump(mode="json"))
        except Exception:
            users.remove(doc_ids=[document_id])
            raise
        return user


def get_user(user_id: str) -> StoredUser | None:
    with _lock, open_database() as db:
        item = db.table("users").get(Query().id == user_id)
        return StoredUser.model_validate(item) if item else None


def get_user_by_email(email: str) -> StoredUser | None:
    email = validate_email(email)
    with _lock, open_database() as db:
        item = db.table("users").get(Query().email == email)
        return StoredUser.model_validate(item) if item else None


def list_users() -> list[StoredUser]:
    with _lock, open_database() as db:
        return [StoredUser.model_validate(item) for item in db.table("users").all()]


def update_user(user_id: str, data: UserUpdate) -> StoredUser | None:
    changes = data.model_dump(exclude_unset=True, exclude_none=True, mode="json")
    if "password" in changes:
        changes["hashed_password"] = bcrypt.hash(changes.pop("password"))
    with _lock, open_database() as db:
        users = db.table("users")
        item = users.get(Query().id == user_id)
        if item is None:
            return None
        if "email" in changes and users.contains((Query().email == changes["email"]) & (Query().id != user_id)):
            raise DuplicateEmailError("Email already registered")
        users.update(changes, Query().id == user_id)
        return StoredUser.model_validate({**item, **changes})


def delete_user(user_id: str) -> bool:
    with _lock, open_database() as db:
        users = db.table("users")
        if not users.contains(Query().id == user_id):
            return False
        db.table("profiles").remove(Query().user_id == user_id)
        users.remove(Query().id == user_id)
        return True


def get_profile(user_id: str) -> Profile | None:
    with _lock, open_database() as db:
        item = db.table("profiles").get(Query().user_id == user_id)
        return Profile.model_validate(item) if item else None


def update_profile(user_id: str, data: ProfileFields) -> Profile | None:
    changes = data.model_dump(exclude_unset=True)
    with _lock, open_database() as db:
        profiles = db.table("profiles")
        item = profiles.get(Query().user_id == user_id)
        if item is None:
            return None
        profiles.update(changes, Query().user_id == user_id)
        return Profile.model_validate({**item, **changes})
