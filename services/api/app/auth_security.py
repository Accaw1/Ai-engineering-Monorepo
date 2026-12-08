"""JWT authentication, credential-version revocation and authorization."""

import os
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt

from . import auth_store
from .auth_models import Role, StoredUser

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def auth_settings() -> tuple[str, int]:
    secret = os.environ.get("JWT_SECRET_KEY", "")
    if len(secret.encode("utf-8")) < 32:
        raise RuntimeError("JWT_SECRET_KEY must contain at least 32 UTF-8 bytes")
    try:
        minutes = int(os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"])
    except (KeyError, ValueError) as exc:
        raise RuntimeError("ACCESS_TOKEN_EXPIRE_MINUTES must be a positive integer") from exc
    if minutes <= 0:
        raise RuntimeError("ACCESS_TOKEN_EXPIRE_MINUTES must be a positive integer")
    return secret, minutes


def create_access_token(user_id: str, *, password_version: str | None = None) -> str:
    secret, minutes = auth_settings()
    if password_version is None:
        user = auth_store.get_user(user_id)
        if user is None:
            raise ValueError("Cannot issue a token for an unknown user")
        password_version = user.password_version
    expires = datetime.now(timezone.utc) + timedelta(minutes=minutes)
    return jwt.encode({
        "sub": user_id, "exp": expires, "purpose": "access", "version": password_version,
    }, secret, algorithm="HS256")


def get_current_user(token: str = Depends(oauth2_scheme)) -> StoredUser:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    secret, _ = auth_settings()
    try:
        payload = jwt.decode(token, secret, algorithms=["HS256"], options={"require_exp": True, "require_sub": True})
        user_id = payload["sub"]
        if not isinstance(user_id, str) or not user_id or payload.get("purpose", "access") != "access":
            raise credentials_error
    except (JWTError, KeyError, TypeError, ValueError, OverflowError) as exc:
        raise credentials_error from exc
    user = auth_store.get_user(user_id)
    if user is None or not user.is_active or payload.get("version", "") != user.password_version:
        raise credentials_error
    return user


def require_staff(user: StoredUser = Depends(get_current_user)) -> StoredUser:
    if user.role not in (Role.ADMIN, Role.MANAGER):
        raise HTTPException(status_code=403, detail="Staff access required")
    return user


def require_admin(user: StoredUser = Depends(get_current_user)) -> StoredUser:
    if user.role != Role.ADMIN:
        raise HTTPException(status_code=403, detail="Administrator access required")
    return user
