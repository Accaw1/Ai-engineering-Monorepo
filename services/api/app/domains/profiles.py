"""Profile endpoints scoped to the authenticated user."""

from fastapi import APIRouter, Depends, HTTPException

from .. import auth_store
from ..auth_models import Profile, ProfileFields, StoredUser
from ..auth_security import get_current_user

router = APIRouter(prefix="/profiles", tags=["profiles"])


@router.get("/me", response_model=Profile)
def get_profile(user: StoredUser = Depends(get_current_user)) -> Profile:
    profile = auth_store.get_profile(user.id)
    if profile is None:
        raise HTTPException(status_code=500, detail="User profile is missing")
    return profile


@router.put("/me", response_model=Profile)
def update_profile(data: ProfileFields, user: StoredUser = Depends(get_current_user)) -> Profile:
    profile = auth_store.update_profile(user.id, data)
    if profile is None:
        raise HTTPException(status_code=500, detail="User profile is missing")
    return profile
