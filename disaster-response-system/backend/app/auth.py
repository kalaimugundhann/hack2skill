from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt

from app.config import settings
from app.database import db_store, pwd_context

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def get_current_user_optional(token: Optional[str] = Depends(oauth2_scheme)) -> Optional[Dict[str, Any]]:
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        username: Optional[str] = payload.get("sub")
        if not username:
            return None
        user = db_store.users.get(username)
        if not user or not user.get("is_active", True):
            return None
        return user
    except JWTError:
        return None


def get_current_user(user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)) -> Dict[str, Any]:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_roles(allowed_roles: List[str]):
    def role_checker(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user['role']}' lacks permission. Required: {', '.join(allowed_roles)}",
            )
        return user
    return role_checker


def apply_privacy_mask_to_coord(lat: Optional[float], lon: Optional[float], user: Optional[Dict[str, Any]], mission_masked: bool = False) -> tuple[Optional[float], Optional[float]]:
    """Coarsen coordinate precision for public/viewer roles or privacy-masked missions."""
    if lat is None or lon is None:
        return lat, lon
    role = user.get("role") if user else "viewer"
    should_mask = mission_masked or (role == "viewer" and db_store.privacy_settings.get("mask_viewer_coordinates", True))
    if not should_mask:
        return lat, lon
    decimals = int(db_store.privacy_settings.get("public_coordinate_decimals", 2))
    return round(lat, decimals), round(lon, decimals)
