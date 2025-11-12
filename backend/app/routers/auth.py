"""
Authentication routes
"""

from datetime import timedelta

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import get_current_user, get_current_user_id
from app.core.config import settings
from app.core.database import get_database
from app.core.security import (create_access_token, get_password_hash,
                               verify_password)
from app.schemas.auth import Token, UserLogin, UserRegister

router = APIRouter()


@router.post("/register", response_model=dict, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserRegister):
    """Register a new user"""
    db = get_database()

    # Check if email or username already exists
    existing_user = await db.users.find_one(
        {
            "$or": [
                {"email": user_data.email.lower()},
                {"username": user_data.username.lower()},
            ]
        }
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or username already exists",
        )

    # Resolve default role 'USER' to role ObjectId if present
    user_role_ids = []
    default_role = await db.roles.find_one({"name": "USER"})
    if default_role and isinstance(default_role.get("_id"), ObjectId):
        user_role_ids = [default_role["_id"]]
    else:
        # Fallback to role name if role doc doesn't exist yet
        user_role_ids = ["USER"]

    # Create new user
    user_doc = {
        "email": user_data.email.lower(),
        "username": user_data.username.lower(),
        "passwordHash": get_password_hash(user_data.password),
        "name": user_data.name,
        "roles": user_role_ids,
        "createdAt": None,
        "updatedAt": None,
    }

    result = await db.users.insert_one(user_doc)
    # Build a safe, serializable payload (avoid ObjectId/unknown types)
    response_user = {
        "id": str(result.inserted_id),
        "email": user_doc.get("email"),
        "username": user_doc.get("username"),
        "name": user_doc.get("name"),
        "roles": [str(r) for r in (user_doc.get("roles") or [])],
    }
    return {"message": "User registered successfully", "user": response_user}


@router.post("/login", response_model=Token)
async def login(credentials: UserLogin):
    """Login and get access token"""
    db = get_database()
    normalized_input = credentials.email_or_username.lower().strip()

    # Try to find user by email or username
    user = await db.users.find_one(
        {"$or": [{"email": normalized_input}, {"username": normalized_input}]}
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/username or password",
        )

    # Verify password
    if not verify_password(credentials.password, user["passwordHash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/username or password",
        )

    # Create access token
    access_token_expires = timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(user["_id"])}, expires_delta=access_token_expires
    )

    # Prepare user data with computed primary role name
    role_ids = []
    roles_value = user.get("roles", [])
    if isinstance(roles_value, list):
        for entry in roles_value:
            if isinstance(entry, str) and ObjectId.is_valid(entry):
                role_ids.append(ObjectId(entry))
            elif isinstance(entry, ObjectId):
                role_ids.append(entry)
    primary_role = "USER"
    if role_ids:
        role_docs = await db.roles.find({"_id": {"$in": role_ids}}).to_list(
            length=len(role_ids)
        )
        if role_docs:
            try:
                highest = max(role_docs, key=lambda r: r.get("hierarchy", 0))
                if isinstance(highest.get("name"), str):
                    primary_role = highest.get("name")
            except Exception:
                pass
    user_data = {
        "id": str(user["_id"]),
        "email": user.get("email"),
        "username": user.get("username"),
        "name": user.get("name"),
        "role": primary_role,
    }

    return {"access_token": access_token, "token_type": "bearer", "user": user_data}


@router.get("/me", response_model=dict)
async def get_current_user_info(user: dict = Depends(get_current_user)):
    """Get current user information"""
    db = get_database()
    # Build roles list if present (ObjectIds or string ids)
    roles: list[dict] = []
    role_ids = []
    roles_value = user.get("roles", [])
    if isinstance(roles_value, list):
        for entry in roles_value:
            if isinstance(entry, str) and ObjectId.is_valid(entry):
                role_ids.append(ObjectId(entry))
            elif isinstance(entry, ObjectId):
                role_ids.append(entry)
    if role_ids:
        role_docs = await db.roles.find({"_id": {"$in": role_ids}}).to_list(
            length=len(role_ids)
        )
        for r in role_docs:
            rid = r.get("_id")
            name = r.get("name")
            if isinstance(rid, ObjectId) and isinstance(name, str):
                roles.append({"id": str(rid), "name": name})
        # compute primary role by highest hierarchy
        try:
            primary = max(role_docs, key=lambda r: r.get("hierarchy", 0))
            primary_name = (
                primary.get("name") if isinstance(primary.get("name"), str) else "USER"
            )
        except Exception:
            primary_name = "USER"
    else:
        primary_name = "USER"
    user_data = {
        "id": user.get("id"),
        "email": user.get("email"),
        "username": user.get("username"),
        "name": user.get("name"),
        "role": primary_name,
        "roles": roles,
    }
    return user_data
