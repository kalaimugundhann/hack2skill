from typing import Any, Dict, List
from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.auth import get_current_user_optional, require_roles
from app.database import db_store
from app.schemas import UserOut

router = APIRouter(prefix="/api/admin", tags=["Admin & Privacy"])


class PrivacySettingsUpdate(BaseModel):
    enable_pii_redaction: bool
    public_coordinate_decimals: int
    mask_viewer_coordinates: bool


@router.get("/users", response_model=List[UserOut])
def list_users(_: dict = Depends(require_roles(["admin", "coordinator"]))):
    return [
        UserOut(
            id=u["id"],
            username=u["username"],
            full_name=u["full_name"],
            email=u["email"],
            role=u["role"],
            organization=u["organization"],
            is_active=u["is_active"],
            created_at=u["created_at"],
        )
        for u in db_store.users.values()
    ]


@router.get("/audit")
def list_audit_logs():
    return db_store.audit_logs[:50]


@router.get("/privacy")
def get_privacy_settings():
    return db_store.privacy_settings


@router.put("/privacy")
def update_privacy_settings(
    payload: PrivacySettingsUpdate,
    user: dict = Depends(get_current_user_optional),
):
    db_store.privacy_settings = {
        "enable_pii_redaction": payload.enable_pii_redaction,
        "public_coordinate_decimals": max(1, min(6, payload.public_coordinate_decimals)),
        "mask_viewer_coordinates": payload.mask_viewer_coordinates,
    }
    actor = user["username"] if user else "admin_session"
    db_store.add_audit(actor, "UPDATE_PRIVACY_SETTINGS", "system", "privacy", db_store.privacy_settings)
    return db_store.privacy_settings
