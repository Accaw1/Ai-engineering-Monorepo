"""Login, current-user and password recovery endpoints."""

import secrets

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from passlib.hash import bcrypt
from pydantic import ValidationError

from .. import auth_store
from ..auth_models import ChangePassword, ForgotPassword, Login, ResetPassword, StoredUser, Token, UserWithProfile
from ..auth_security import create_access_token, get_current_user
from ..password_recovery import FORGOT_CONFIRMATION, consume_reset_token, request_password_reset

router = APIRouter(prefix="/auth", tags=["auth"])
_dummy_hash = bcrypt.hash(secrets.token_urlsafe(32))


@router.post(
    "/login",
    response_model=Token,
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "application/json": {
                    "schema": {
                        "type": "object",
                        "required": ["email", "password"],
                        "properties": {"email": {"type": "string"}, "password": {"type": "string", "format": "password"}},
                    }
                },
                "application/x-www-form-urlencoded": {
                    "schema": {
                        "type": "object",
                        "required": ["username", "password"],
                        "properties": {"username": {"type": "string"}, "password": {"type": "string", "format": "password"}},
                    }
                },
            },
        }
    },
)
async def login(request: Request) -> Token:
    content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    try:
        if content_type == "application/json":
            data = await request.json()
        elif content_type == "application/x-www-form-urlencoded":
            form = await request.form()
            data = {"email": form.get("username"), "password": form.get("password")}
        else:
            raise HTTPException(status_code=415, detail="Expected JSON or form credentials")
        credentials = Login.model_validate(data)
    except (ValueError, ValidationError) as exc:
        raise HTTPException(status_code=422, detail="Invalid login payload") from exc

    return await run_in_threadpool(authenticate, credentials)


def authenticate(credentials: Login) -> Token:
    user = auth_store.get_user_by_email(credentials.email)
    valid_password = bcrypt.verify(credentials.password, user.hashed_password if user else _dummy_hash)
    if user is None or not valid_password or not user.is_active:
        raise HTTPException(status_code=401, detail="Invalid credentials", headers={"WWW-Authenticate": "Bearer"})
    return Token(access_token=create_access_token(user.id, password_version=user.password_version))


@router.get("/me", response_model=UserWithProfile)
def me(user: StoredUser = Depends(get_current_user)) -> UserWithProfile:
    profile = auth_store.get_profile(user.id)
    if profile is None:
        raise HTTPException(status_code=500, detail="User profile is missing")
    return UserWithProfile(**user.model_dump(exclude={"hashed_password"}), profile=profile)


@router.post("/forgot-password")
def forgot_password(data: ForgotPassword, background: BackgroundTasks, response: Response) -> dict[str, str]:
    response.headers["Cache-Control"] = "no-store"
    background.add_task(request_password_reset, data.email)
    return {"message": FORGOT_CONFIRMATION}


@router.post("/reset-password")
def reset_password(data: ResetPassword, response: Response) -> dict[str, str]:
    response.headers["Cache-Control"] = "no-store"
    if not consume_reset_token(data.token, data.new_password):
        raise HTTPException(status_code=400, detail="This reset link is invalid, expired, or already used. Request a new link.")
    return {"message": "Password reset. Sign in with your new password."}


@router.post("/change-password")
def change_password(data: ChangePassword, response: Response, user: StoredUser = Depends(get_current_user)) -> dict[str, str]:
    response.headers["Cache-Control"] = "no-store"
    if not auth_store.change_password(user, data.current_password, data.new_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect or your credentials changed.")
    return {"message": "Password changed. All sessions have been signed out. Sign in with your new password."}
