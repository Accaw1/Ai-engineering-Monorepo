"""User registration and credential management."""

from fastapi import APIRouter, Depends, HTTPException, Response, status

from .. import auth_store
from ..auth_models import Role, StoredUser, User, UserCreate, UserUpdate
from ..auth_security import get_current_user, require_admin
from .incidents.service import analysis_store

router = APIRouter(prefix="/users", tags=["users"])


def require_owner_or_admin(user_id: str, current: StoredUser) -> None:
    if current.id != user_id and current.role != Role.ADMIN:
        raise HTTPException(status_code=403, detail="Access to another user's account is forbidden")


@router.post("", response_model=User, status_code=status.HTTP_201_CREATED)
def register(data: UserCreate) -> StoredUser:
    try:
        return auth_store.create_user(data)
    except auth_store.DuplicateEmailError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("", response_model=list[User])
def list_users(_: StoredUser = Depends(require_admin)) -> list[StoredUser]:
    return auth_store.list_users()


@router.get("/{user_id}", response_model=User)
def get_user(user_id: str, current: StoredUser = Depends(get_current_user)) -> StoredUser:
    require_owner_or_admin(user_id, current)
    user = auth_store.get_user(user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.put("/{user_id}", response_model=User)
def update_user(user_id: str, data: UserUpdate, current: StoredUser = Depends(get_current_user)) -> StoredUser:
    require_owner_or_admin(user_id, current)
    if any(getattr(data, field) is None for field in data.model_fields_set):
        raise HTTPException(status_code=422, detail="Credential fields cannot be null")
    if current.role != Role.ADMIN and ({"role", "is_active"} & data.model_fields_set):
        raise HTTPException(status_code=403, detail="Only administrators can change roles or active status")
    if "password" in data.model_fields_set and current.id == user_id:
        raise HTTPException(status_code=400, detail="Use /auth/change-password and provide your current password")
    try:
        user = auth_store.update_user(user_id, data)
    except auth_store.DuplicateEmailError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: str, current: StoredUser = Depends(get_current_user)) -> Response:
    require_owner_or_admin(user_id, current)
    if not auth_store.delete_user(user_id):
        raise HTTPException(status_code=404, detail="User not found")
    analysis_store.remove(user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
