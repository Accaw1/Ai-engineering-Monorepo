"""TinyDB storage for users, profiles and single-use password reset state."""

import os
import secrets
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
            password_version=str(uuid4()),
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
        changes.update(_password_changes(changes.pop("password")))
    if "email" in changes:
        changes["reset_token_hash"] = None
    with _lock, open_database() as db:
        users = db.table("users")
        item = users.get(Query().id == user_id)
        if item is None:
            return None
        if "email" in changes and users.contains((Query().email == changes["email"]) & (Query().id != user_id)):
            raise DuplicateEmailError("Email already registered")
        users.update(changes, Query().id == user_id)
        return StoredUser.model_validate({**item, **changes})


def _password_changes(password: str) -> dict[str, str | None]:
    return {
        "hashed_password": bcrypt.hash(password),
        "password_version": str(uuid4()),
        "reset_token_hash": None,
    }


def store_reset_token(user: StoredUser, token_hash: str) -> bool:
    with _lock, open_database() as db:
        users = db.table("users")
        item = users.get(Query().id == user.id)
        if item is None:
            return False
        current = StoredUser.model_validate(item)
        if not current.is_active or current.password_version != user.password_version or current.email != user.email:
            return False
        users.update({"reset_token_hash": token_hash}, Query().id == user.id)
        return True


def reset_password(user_id: str, version: str, token_hash: str, password: str) -> bool:
    # Consumption and password rotation share one locked TinyDB update.
    with _lock, open_database() as db:
        users = db.table("users")
        item = users.get(Query().id == user_id)
        if item is None:
            return False
        user = StoredUser.model_validate(item)
        if (not user.is_active or user.password_version != version or user.reset_token_hash is None
                or not secrets.compare_digest(user.reset_token_hash, token_hash)):
            return False
        users.update(_password_changes(password), Query().id == user_id)
        return True


def change_password(user: StoredUser, current_password: str, new_password: str) -> bool:
    with _lock, open_database() as db:
        users = db.table("users")
        item = users.get(Query().id == user.id)
        if item is None:
            return False
        current = StoredUser.model_validate(item)
        if (not current.is_active or current.password_version != user.password_version
                or not bcrypt.verify(current_password, current.hashed_password)):
            return False
        users.update(_password_changes(new_password), Query().id == user.id)
        return True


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
