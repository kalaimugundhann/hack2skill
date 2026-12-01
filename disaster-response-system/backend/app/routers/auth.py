import uuid
from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import create_access_token, get_current_user, hash_password, verify_password
from app.database import db_store, now_iso
from app.schemas import LoginRequest, TokenResponse, UserCreate, UserOut

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _to_user_out(u: dict) -> UserOut:
    return UserOut(
        id=u["id"],
        username=u["username"],
        full_name=u["full_name"],
        email=u["email"],
        role=u["role"],
        organization=u["organization"],
        is_active=u["is_active"],
        created_at=u["created_at"],
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest):
    user = db_store.users.get(payload.username)
    if not user or not verify_password(payload.password, user["hashed_password"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")
    if not user.get("is_active", True):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is disabled")

    token = create_access_token({"sub": user["username"], "role": user["role"]})
    db_store.add_audit(user["username"], "USER_LOGIN", "user", user["id"])
    return TokenResponse(access_token=token, user=_to_user_out(user))


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate):
    if payload.username in db_store.users:
        raise HTTPException(status_code=400, detail="Username already exists")
    user = {
        "id": str(uuid.uuid4()),
        "username": payload.username,
        "full_name": payload.full_name,
        "email": payload.email,
        "hashed_password": hash_password(payload.password),
        "role": payload.role,
        "organization": payload.organization,
        "is_active": True,
        "created_at": now_iso(),
    }
    db_store.users[payload.username] = user
    db_store.add_audit(payload.username, "USER_REGISTER", "user", user["id"])
    return _to_user_out(user)


@router.get("/me", response_model=UserOut)
def get_me(current_user: dict = Depends(get_current_user)):
    return _to_user_out(current_user)
