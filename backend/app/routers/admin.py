"""
Admin routes for managing users, roles, features and module permissions
"""

import re
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import (CRUD_ACTIONS, DEFAULT_MODULES,
                           ensure_feature_permission, ensure_module_permission,
                           get_current_user, has_module_permission,
                           is_super_admin, require_super_admin)
from app.core.database import get_database
from app.schemas.admin import (FeatureCreate, FeatureUpdate,
                               ModulePermissionsUpdate, RoleCreate, RoleUpdate,
                               UserUpdate)

router = APIRouter()

# Legacy feature-level assignment helpers removed; module-level permissions are the source of truth.


async def _migrate_features_to_modules_if_needed(db) -> None:
    """If modules collection is empty but legacy features exist, copy them into modules."""
    try:
        modules_count = await db.modules.count_documents({})
        if modules_count > 0:
            return
        legacy_count = await db.features.count_documents({})
        if legacy_count == 0:
            return
        legacy = await db.features.find({}).to_list(length=legacy_count)
        if not legacy:
            return
        documents = []
        for doc in legacy:
            documents.append(
                {
                    # keep _id to preserve references
                    "_id": doc.get("_id"),
                    "key": doc.get("key"),
                    "name": doc.get("name"),
                    "description": doc.get("description"),
                    "icon": doc.get("icon"),
                    "isActive": doc.get("isActive", True),
                    "createdAt": doc.get("createdAt"),
                    "updatedAt": doc.get("updatedAt"),
                }
            )
        if documents:
            await db.modules.insert_many(documents, ordered=False)
            # Drop legacy collection after successful copy
            try:
                await db.features.drop()
            except Exception:
                pass
    except Exception:
        # best-effort migration; ignore errors
        pass


def current_timestamp() -> datetime:
    return datetime.utcnow()


# Removed legacy _normalize_permission_list (feature-level perms). Module-level permissions are used.


def _serialize_role(role: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": str(role["_id"]),
        "name": role.get("name"),
        "description": role.get("description"),
        "hierarchy": role.get("hierarchy", 0),
        "isActive": role.get("isActive", True),
        "createdAt": role.get("createdAt"),
        "updatedAt": role.get("updatedAt"),
    }


def _serialize_feature(feature: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": str(feature["_id"]),
        "key": feature.get("key"),
        "name": feature.get("name"),
        "description": feature.get("description"),
        "icon": feature.get("icon"),
        "isActive": feature.get("isActive", True),
        "createdAt": feature.get("createdAt"),
        "updatedAt": feature.get("updatedAt"),
    }


async def _serialize_user(db, user_doc: Dict[str, Any]) -> Dict[str, Any]:
    # Collect multi-role info
    role_ids: List[ObjectId] = []
    role_names: List[str] = []
    roles_value = user_doc.get("roles", [])
    if isinstance(roles_value, list):
        for entry in roles_value:
            if isinstance(entry, ObjectId):
                role_ids.append(entry)
            elif isinstance(entry, str) and ObjectId.is_valid(entry):
                role_ids.append(ObjectId(entry))
            elif isinstance(entry, str):
                role_names.append(entry)
    # Legacy single role ignored in new implementation
    # Resolve role documents
    role_docs: List[Dict[str, Any]] = []
    if role_ids:
        role_docs.extend(
            await db.roles.find({"_id": {"$in": role_ids}}).to_list(
                length=len(role_ids)
            )
        )
    if role_names:
        role_docs.extend(
            await db.roles.find({"name": {"$in": role_names}}).to_list(
                length=len(role_names)
            )
        )
    # Deduplicate by _id
    seen: set[ObjectId] = set()
    assigned_roles: List[Dict[str, Any]] = []
    primary_role_name = "USER"
    highest_hierarchy = -10_000
    for r in role_docs:
        rid = r.get("_id")
        if isinstance(rid, ObjectId) and rid not in seen:
            seen.add(rid)
            assigned_roles.append({"id": str(rid), "name": r.get("name")})
        # track highest hierarchy for primary display role
        try:
            hier = int(r.get("hierarchy", 0))
        except Exception:
            hier = 0
        if hier >= highest_hierarchy and isinstance(r.get("name"), str):
            highest_hierarchy = hier
            primary_role_name = r.get("name")
    return {
        "id": str(user_doc["_id"]),
        "name": user_doc.get("name"),
        "username": user_doc.get("username"),
        "email": user_doc.get("email"),
        "role": primary_role_name,
        "roles": assigned_roles,
        "isMainAdmin": is_super_admin(user_doc),
        "createdAt": user_doc.get("createdAt"),
        "updatedAt": user_doc.get("updatedAt"),
    }


def _serialize_module_permissions(permissions: Dict[str, Any]) -> Dict[str, bool]:
    result = {action: False for action in CRUD_ACTIONS}
    if isinstance(permissions, dict):
        for action, allowed in permissions.items():
            if action in CRUD_ACTIONS:
                result[action] = bool(allowed)
    return result


# ---------------------------------------------------------------------------
# Role management
# ---------------------------------------------------------------------------


@router.get("/roles", response_model=dict)
async def get_roles(user: dict = Depends(get_current_user)):
    db = get_database()
    await ensure_module_permission(user, "roles", "read")

    roles = await db.roles.find({}).sort("hierarchy", -1).to_list(length=500)
    return {"roles": [_serialize_role(role) for role in roles]}


@router.post("/roles", response_model=dict, status_code=status.HTTP_201_CREATED)
async def create_role(role_data: RoleCreate, user: dict = Depends(get_current_user)):
    db = get_database()
    await ensure_module_permission(user, "roles", "create")

    existing = await db.roles.find_one({"name": role_data.name})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Role already exists"
        )

    now = current_timestamp()
    role_doc = {
        "name": role_data.name,
        "description": role_data.description,
        "hierarchy": role_data.hierarchy,
        "isActive": True,
        "createdAt": now,
        "updatedAt": now,
    }
    result = await db.roles.insert_one(role_doc)
    inserted = await db.roles.find_one({"_id": result.inserted_id})
    return _serialize_role(inserted)


@router.get("/roles/{role_id}", response_model=dict)
async def get_role(role_id: str, user: dict = Depends(get_current_user)):
    db = get_database()
    await ensure_module_permission(user, "roles", "read")

    if not ObjectId.is_valid(role_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role ID"
        )

    role = await db.roles.find_one({"_id": ObjectId(role_id)})
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Role not found"
        )

    return _serialize_role(role)


@router.put("/roles/{role_id}", response_model=dict)
async def update_role(
    role_id: str, role_data: RoleUpdate, user: dict = Depends(get_current_user)
):
    db = get_database()
    await ensure_module_permission(user, "roles", "update")

    if not ObjectId.is_valid(role_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role ID"
        )

    role_object_id = ObjectId(role_id)
    role = await db.roles.find_one({"_id": role_object_id})
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Role not found"
        )

    if (
        role["name"] == "SUPER_ADMIN"
        and role_data.name
        and role_data.name != "SUPER_ADMIN"
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot rename SUPER_ADMIN role",
        )

    update_fields: Dict[str, Any] = {}
    if role_data.name and role_data.name != role["name"]:
        existing = await db.roles.find_one({"name": role_data.name})
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Role name already exists"
            )
        update_fields["name"] = role_data.name
    if role_data.description is not None:
        update_fields["description"] = role_data.description
    if role_data.hierarchy is not None:
        update_fields["hierarchy"] = role_data.hierarchy
    if role_data.is_active is not None:
        update_fields["isActive"] = role_data.is_active

    if update_fields:
        update_fields["updatedAt"] = current_timestamp()
        await db.roles.update_one({"_id": role_object_id}, {"$set": update_fields})

    updated_role = await db.roles.find_one({"_id": role_object_id})
    return _serialize_role(updated_role)


@router.delete("/roles/{role_id}", status_code=status.HTTP_200_OK)
async def delete_role(role_id: str, user: dict = Depends(get_current_user)):
    db = get_database()
    await ensure_module_permission(user, "roles", "delete")

    if not ObjectId.is_valid(role_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role ID"
        )

    role_object_id = ObjectId(role_id)
    role = await db.roles.find_one({"_id": role_object_id})
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Role not found"
        )

    if role.get("name") == "SUPER_ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot delete SUPER_ADMIN role",
        )

    user_with_role = await db.users.find_one({"roles": role_object_id})
    if user_with_role:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete role that is assigned to users",
        )

    await db.roles.delete_one({"_id": role_object_id})
    await db.module_role_permissions.delete_many({"roleId": role_object_id})
    return {"message": "Role deleted successfully"}


# ---------------------------------------------------------------------------
# User management
# ---------------------------------------------------------------------------


@router.get("/users", response_model=dict)
async def get_users(user: dict = Depends(get_current_user)):
    db = get_database()
    await ensure_module_permission(user, "users", "read")

    users = await db.users.find({}).sort("createdAt", -1).to_list(length=1000)
    serialized = [await _serialize_user(db, user_doc) for user_doc in users]
    return {"users": serialized}


@router.put("/users/{user_id}", response_model=dict)
async def update_user_role(
    user_id: str,
    user_data: UserUpdate,
    current_user: dict = Depends(get_current_user),
):
    db = get_database()
    await ensure_module_permission(current_user, "users", "update")

    if not ObjectId.is_valid(user_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user ID"
        )

    if current_user.get("id") == user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot change your own roles",
        )

    user_object_id = ObjectId(user_id)
    target_user = await db.users.find_one({"_id": user_object_id})
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )

    role = await db.roles.find_one({"name": user_data.role})
    if not role:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Role not found"
        )

    # Replace roles array with this single role assignment (no legacy single field write)
    await db.users.update_one(
        {"_id": user_object_id},
        {"$set": {"roles": [role["_id"]], "updatedAt": current_timestamp()}},
    )

    updated_user = await db.users.find_one({"_id": user_object_id})
    return await _serialize_user(db, updated_user)


# Legacy direct feature assignment endpoints removed; use module_user_permissions via
# /api/admin/permissions/users/{userId}


# ---------------------------------------------------------------------------
# Feature management
# ---------------------------------------------------------------------------


async def get_features(user: dict = Depends(get_current_user)):
    db = get_database()
    await ensure_module_permission(user, "modules", "read")

    await _migrate_features_to_modules_if_needed(db)
    features = await db.modules.find({}).sort("createdAt", -1).to_list(length=1000)
    features_list: List[Dict[str, Any]] = []
    for feature in features:
        features_list.append(_serialize_feature(feature))

    return {"modules": features_list}


@router.get("/modules", response_model=dict)
async def get_modules(user: dict = Depends(get_current_user)):
    return await get_features(user)


async def create_feature(
    feature_data: FeatureCreate, user: dict = Depends(get_current_user)
):
    db = get_database()
    await ensure_module_permission(user, "modules", "create")

    await _migrate_features_to_modules_if_needed(db)

    # enforce unique key
    existing = await db.modules.find_one({"key": feature_data.key})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Feature key already exists"
        )

    now = current_timestamp()
    doc = {
        "key": feature_data.key,
        "name": feature_data.name,
        "description": feature_data.description,
        "icon": feature_data.icon,
        "isActive": feature_data.is_active,
        "createdAt": now,
        "updatedAt": now,
    }
    result = await db.modules.insert_one(doc)
    inserted = await db.modules.find_one({"_id": result.inserted_id})
    return _serialize_feature(inserted)


@router.post("/modules", response_model=dict, status_code=status.HTTP_201_CREATED)
async def create_module_item(
    feature_data: FeatureCreate, user: dict = Depends(get_current_user)
):
    return await create_feature(feature_data, user)


async def get_feature_summary(user: dict = Depends(get_current_user)):
    db = get_database()

    await _migrate_features_to_modules_if_needed(db)
    features = await db.modules.find({}).sort("name", 1).to_list(length=1000)
    # Filter to modules where caller has read permission (module-level)
    summary: List[Dict[str, Any]] = []
    for feature in features:
        key = feature.get("key")
        if not isinstance(key, str):
            continue
        if not await has_module_permission(user, key, "read"):
            continue
        summary.append(_serialize_feature(feature))

    return {"modules": summary}


@router.get("/modules/summary", response_model=dict)
async def get_module_summary(user: dict = Depends(get_current_user)):
    return await get_feature_summary(user)


async def get_feature(feature_id: str, user: dict = Depends(get_current_user)):
    db = get_database()

    if not ObjectId.is_valid(feature_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid feature ID"
        )

    feature_object_id = ObjectId(feature_id)
    await _migrate_features_to_modules_if_needed(db)
    feature = await db.modules.find_one({"_id": feature_object_id})
    if not feature:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Feature not found"
        )

    # Authorization: allow if user has modules:read OR per-module read for this module key/name
    allowed = await has_module_permission(user, "modules", "read")
    if not allowed:
        module_key = feature.get("key") or feature.get("name")
        if isinstance(module_key, str):
            allowed = await has_module_permission(user, module_key, "read")
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operation requires read permission for this module",
        )

    return _serialize_feature(feature)


async def update_feature(
    feature_id: str,
    feature_data: FeatureUpdate,
    user: dict = Depends(get_current_user),
):
    db = get_database()

    if not ObjectId.is_valid(feature_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid feature ID"
        )

    feature_object_id = ObjectId(feature_id)
    await _migrate_features_to_modules_if_needed(db)
    feature = await db.modules.find_one({"_id": feature_object_id})
    if not feature:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Feature not found"
        )

    # Authorization: allow if user has modules:update OR per-module update for this module key/name
    allowed = await has_module_permission(user, "modules", "update")
    if not allowed:
        module_key = feature.get("key") or feature.get("name")
        if isinstance(module_key, str):
            allowed = await has_module_permission(user, module_key, "update")
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operation requires update permission for this module",
        )

    update_fields: Dict[str, Any] = {}
    if feature_data.name is not None:
        update_fields["name"] = feature_data.name
    if feature_data.description is not None:
        update_fields["description"] = feature_data.description
    if feature_data.icon is not None:
        update_fields["icon"] = feature_data.icon
    if feature_data.is_active is not None:
        update_fields["isActive"] = feature_data.is_active

    if update_fields:
        update_fields["updatedAt"] = current_timestamp()
        await db.modules.update_one({"_id": feature_object_id}, {"$set": update_fields})

    updated_feature = await db.modules.find_one({"_id": feature_object_id})
    return _serialize_feature(updated_feature)


@router.put("/modules/{feature_id}", response_model=dict)
async def update_module(
    feature_id: str,
    feature_data: FeatureUpdate,
    user: dict = Depends(get_current_user),
):
    return await update_feature(feature_id, feature_data, user)


@router.get("/modules/{feature_id}", response_model=dict)
async def read_module(feature_id: str, user: dict = Depends(get_current_user)):
    return await get_feature(feature_id, user)


async def delete_feature(feature_id: str, user: dict = Depends(get_current_user)):
    db = get_database()

    if not ObjectId.is_valid(feature_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid feature ID"
        )

    feature_object_id = ObjectId(feature_id)
    await _migrate_features_to_modules_if_needed(db)
    feature = await db.modules.find_one({"_id": feature_object_id})
    if not feature:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Feature not found"
        )

    # Authorization: allow if user has modules:delete OR per-module delete for this module key/name
    allowed = await has_module_permission(user, "modules", "delete")
    if not allowed:
        module_key = feature.get("key") or feature.get("name")
        if isinstance(module_key, str):
            allowed = await has_module_permission(user, module_key, "delete")
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operation requires delete permission for this module",
        )

    # Clean up module-level permission overrides for this module key
    module_key = feature.get("key")
    if isinstance(module_key, str):
        # Remove module from role permission docs (new schema) and legacy clean-up
        await db.module_role_permissions.update_many(
            {},
            {"$pull": {"modules": {"module": module_key}}},
        )
        await db.module_role_permissions.delete_many({"module": module_key})
        # Per-user module permissions disabled; nothing to clean for users
    await db.modules.delete_one({"_id": feature_object_id})

    return {"message": "Feature deleted successfully"}


@router.delete("/modules/{feature_id}", status_code=status.HTTP_200_OK)
async def delete_module(feature_id: str, user: dict = Depends(get_current_user)):
    return await delete_feature(feature_id, user)


# Legacy feature-level role assignments removed; use /api/admin/permissions/roles/{roleId}


# ---------------------------------------------------------------------------
# Module permissions
# ---------------------------------------------------------------------------


@router.get("/module-registry", response_model=dict)
async def list_modules(user: dict = Depends(get_current_user)):
    db = get_database()
    # Do not require global modules:read; instead, filter the registry to modules the user can read
    modules = (
        await db.modules.find({}, {"name": 1}).sort("name", 1).to_list(length=1000)
    )
    db_names = [m.get("name") for m in modules if isinstance(m.get("name"), str)]
    # Case-insensitive dedupe while preserving first-seen casing
    merged_map: Dict[str, str] = {}
    for name in db_names:
        if isinstance(name, str):
            lower = name.lower()
            if lower not in merged_map:
                merged_map[lower] = name
    for d in DEFAULT_MODULES:
        lower = d.lower()
        if lower not in merged_map:
            merged_map[lower] = d
    # Include modules present in role permissions for this user (new and legacy schema)
    role_ids: List[ObjectId] = []
    roles_value = user.get("roles", [])
    if isinstance(roles_value, list):
        for entry in roles_value:
            if isinstance(entry, ObjectId):
                role_ids.append(entry)
            elif isinstance(entry, str) and ObjectId.is_valid(entry):
                role_ids.append(ObjectId(entry))
            elif isinstance(entry, str):
                role_doc = await db.roles.find_one({"name": entry})
                if role_doc:
                    role_ids.append(role_doc["_id"])
    if role_ids:
        role_docs = await db.module_role_permissions.find(
            {"roleId": {"$in": role_ids}}
        ).to_list(length=2000)
        for rd in role_docs:
            modules_list = rd.get("modules")
            if isinstance(modules_list, list):
                for entry in modules_list:
                    m = entry.get("module")
                    if isinstance(m, str) and m.strip():
                        lower = m.lower()
                        if lower not in merged_map:
                            merged_map[lower] = m
            else:
                m = rd.get("module")
                if isinstance(m, str) and m.strip():
                    lower = m.lower()
                    if lower not in merged_map:
                        merged_map[lower] = m
    # Filter by per-module read permission
    allowed: List[str] = []
    for lower, original in merged_map.items():
        try:
            if await has_module_permission(user, original, "read"):
                allowed.append(original)
        except Exception:
            # If validation fails, skip
            continue
    # Final dedupe and stable sort
    names = sorted({n.lower(): n for n in allowed}.values(), key=lambda s: s.lower())
    return {"modules": names, "actions": list(CRUD_ACTIONS)}


@router.post(
    "/module-registry", response_model=dict, status_code=status.HTTP_201_CREATED
)
async def create_module(
    payload: Dict[str, str], user: dict = Depends(get_current_user)
):
    db = get_database()
    await ensure_module_permission(user, "modules", "update")
    name = (payload.get("name") or "").strip().lower()
    if not name or any(c in name for c in " /\\"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid module name"
        )
    # case-insensitive uniqueness
    existing = await db.modules.find_one(
        {"name": {"$regex": f"^{re.escape(name)}$", "$options": "i"}}
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Module already exists"
        )
    doc = {
        "name": name,
        "createdAt": current_timestamp(),
        "updatedAt": current_timestamp(),
    }
    await db.modules.insert_one(doc)
    return {"name": name}


@router.delete(
    "/module-registry/legacy-features",
    response_model=dict,
    status_code=status.HTTP_200_OK,
)
async def drop_legacy_features_collection(_: dict = Depends(require_super_admin)):
    """Dangerous: Permanently drop the legacy 'features' collection after migration."""
    db = get_database()
    try:
        # Perform copy if needed, then drop (copy fn also drops on success)
        await _migrate_features_to_modules_if_needed(db)
        # Ensure dropped if still exists
        collections = await db.list_collection_names()
        if "features" in collections:
            await db.features.drop()
        return {"message": "Legacy 'features' collection removed (if it existed)"}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to drop legacy collection: {exc}",
        )


@router.delete(
    "/module-registry/user-permissions",
    response_model=dict,
    status_code=status.HTTP_200_OK,
)
async def drop_user_module_permissions_collection(
    _: dict = Depends(require_super_admin),
):
    """Dangerous: Permanently drop the 'module_user_permissions' collection since per-user overrides are disabled."""
    db = get_database()
    try:
        collections = await db.list_collection_names()
        if "module_user_permissions" in collections:
            await db.module_user_permissions.drop()
        return {
            "message": "'module_user_permissions' collection removed (if it existed)"
        }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to drop module_user_permissions: {exc}",
        )


# Extra cleanup: drop legacy feature assignment collections (no longer used)
@router.delete(
    "/legacy/feature-assignments", response_model=dict, status_code=status.HTTP_200_OK
)
async def drop_legacy_feature_assignment_collections(
    _: dict = Depends(require_super_admin),
):
    db = get_database()
    try:
        collections = await db.list_collection_names()
        dropped = []
        if "feature_role_assignments" in collections:
            await db.feature_role_assignments.drop()
            dropped.append("feature_role_assignments")
        if "feature_user_assignments" in collections:
            await db.feature_user_assignments.drop()
            dropped.append("feature_user_assignments")
        return {"dropped": dropped}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to drop legacy feature assignment collections: {exc}",
        )


# ---------------------------------------------------------------------------
# Migrations
# ---------------------------------------------------------------------------


@router.post("/migrations/backfill-user-roles", response_model=dict)
async def backfill_user_roles(_: dict = Depends(require_super_admin)):
    """
    Backfill users: move legacy single 'role' value into the 'roles' array.
    If a matching role document exists by name, store its ObjectId; otherwise, store the name.
    Also unsets the legacy 'role' field after a successful update.
    """
    db = get_database()
    updated = 0
    skipped = 0
    errors = 0
    processed = 0

    # Find users that either don't have roles or have an empty roles array, and have a legacy 'role' string
    cursor = db.users.find(
        {
            "$and": [
                {"$or": [{"roles": {"$exists": False}}, {"roles": {"$size": 0}}]},
                {"role": {"$type": "string"}},
            ]
        }
    )

    async for user_doc in cursor:
        processed += 1
        try:
            legacy_role = user_doc.get("role")
            if not isinstance(legacy_role, str) or legacy_role.strip() == "":
                skipped += 1
                continue
            role_name = legacy_role.strip()

            # Try to resolve to Role ObjectId
            role_doc = await db.roles.find_one({"name": role_name})
            if role_doc and role_doc.get("_id"):
                new_roles = [role_doc["_id"]]
            else:
                new_roles = [role_name]

            await db.users.update_one(
                {"_id": user_doc["_id"]},
                {
                    "$set": {"roles": new_roles, "updatedAt": current_timestamp()},
                    "$unset": {"role": ""},
                },
            )
            updated += 1
        except Exception:
            errors += 1

    return {
        "processed": processed,
        "updated": updated,
        "skipped": skipped,
        "errors": errors,
    }


@router.get("/permissions/roles/{role_id}", response_model=dict)
async def get_role_module_permissions(
    role_id: str, user: dict = Depends(get_current_user)
):
    db = get_database()
    await ensure_module_permission(user, "roles", "read")

    if not ObjectId.is_valid(role_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role ID"
        )

    role_object_id = ObjectId(role_id)
    # New schema: single document per role with array of module permissions
    role_doc = await db.module_role_permissions.find_one({"roleId": role_object_id})
    response: List[Dict[str, Any]] = []
    if role_doc and isinstance(role_doc.get("modules"), list):
        for entry in role_doc["modules"]:
            m = entry.get("module")
            if isinstance(m, str):
                response.append(
                    {
                        "module": m,
                        "permissions": _serialize_module_permissions(
                            entry.get("permissions", {})
                        ),
                    }
                )
    else:
        # Back-compat: legacy schema had one document per module
        permissions_cursor = db.module_role_permissions.find({"roleId": role_object_id})
        permissions_docs = await permissions_cursor.to_list(length=200)
        for doc in permissions_docs:
            response.append(
                {
                    "module": doc.get("module"),
                    "permissions": _serialize_module_permissions(
                        doc.get("permissions", {})
                    ),
                }
            )

    return {"modulePermissions": response}


@router.put("/permissions/roles/{role_id}", response_model=dict)
async def update_role_module_permissions(
    role_id: str,
    payload: ModulePermissionsUpdate,
    user: dict = Depends(get_current_user),
):
    db = get_database()
    await ensure_module_permission(user, "roles", "update")

    if not ObjectId.is_valid(role_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role ID"
        )

    role_object_id = ObjectId(role_id)
    role = await db.roles.find_one({"_id": role_object_id})
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Role not found"
        )

    modules_array: List[Dict[str, Any]] = []
    for entry in payload.module_permissions:
        if not isinstance(entry.module, str):
            continue
        permissions = _serialize_module_permissions(entry.permissions.model_dump())
        modules_array.append(
            {
                "module": entry.module,
                "permissions": permissions,
            }
        )
    await db.module_role_permissions.replace_one(
        {"roleId": role_object_id},
        {
            "roleId": role_object_id,
            "modules": modules_array,
            "updatedAt": current_timestamp(),
        },
        upsert=True,
    )

    return await get_role_module_permissions(role_id, user)


@router.get("/permissions/users/{user_id}", response_model=dict)
async def get_user_module_permissions(
    user_id: str, user: dict = Depends(get_current_user)
):
    db = get_database()
    await ensure_module_permission(user, "modules", "read")

    if not ObjectId.is_valid(user_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user ID"
        )

    user_object_id = ObjectId(user_id)
    # Direct per-user module permissions are disabled
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Direct user module permissions are disabled; use role permissions instead",
    )


@router.put("/permissions/users/{user_id}", response_model=dict)
async def update_user_module_permissions(
    user_id: str,
    payload: ModulePermissionsUpdate,
    user: dict = Depends(get_current_user),
):
    db = get_database()
    await ensure_module_permission(user, "modules", "update")

    if not ObjectId.is_valid(user_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user ID"
        )

    user_object_id = ObjectId(user_id)
    target_user = await db.users.find_one({"_id": user_object_id})
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )

    # Direct per-user module permissions are disabled
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Direct user module permissions are disabled; assign role permissions instead",
    )


# ---------------------------------------------------------------------------
# Effective module permissions for current user
# ---------------------------------------------------------------------------


@router.get("/permissions/me", response_model=dict)
async def get_my_effective_module_permissions(
    current_user: dict = Depends(get_current_user),
):
    """Return unioned module permissions for the current user across direct user overrides and all roles."""
    db = get_database()
    # Load both names and keys and alias them to canonical ids (prefer key)
    module_docs = await db.modules.find({}, {"name": 1, "key": 1}).to_list(length=1000)
    alias_map: Dict[str, List[str]] = {}  # ident_lower -> all idents for its module
    canonical_of: Dict[str, str] = {}  # ident_lower -> canonical_lower (prefer key)
    canonical_set: set[str] = set()
    for doc in module_docs:
        name_val = doc.get("name")
        key_val = doc.get("key")
        idents: List[str] = []
        if isinstance(name_val, str):
            idents.append(name_val)
        if isinstance(key_val, str):
            idents.append(key_val)
        if not idents:
            continue
        lowered = [i.lower() for i in idents if isinstance(i, str)]
        canonical = key_val.lower() if isinstance(key_val, str) else lowered[0]
        canonical_set.add(canonical)
        for ident in lowered:
            alias_map[ident] = lowered
            canonical_of[ident] = canonical

    if not canonical_set:
        for i in DEFAULT_MODULES:
            alias_map[i] = [i]
            canonical_of[i] = i
            canonical_set.add(i)

    # Build initial map with all False per canonical id
    result: Dict[str, Dict[str, bool]] = {
        c: {a: False for a in CRUD_ACTIONS} for c in canonical_set
    }

    user_id = current_user.get("id")
    user_oid = ObjectId(user_id) if user_id and ObjectId.is_valid(user_id) else None

    # Direct per-user overrides disabled → skip. Only role-based union applies.

    # Union in role permissions (OR)
    # Get all role ids from user
    role_ids: List[ObjectId] = []
    roles_value = current_user.get("roles", [])
    if isinstance(roles_value, list):
        for entry in roles_value:
            if isinstance(entry, ObjectId):
                role_ids.append(entry)
            elif isinstance(entry, str) and ObjectId.is_valid(entry):
                role_ids.append(ObjectId(entry))
            elif isinstance(entry, str):
                role_doc = await db.roles.find_one({"name": entry})
                if role_doc:
                    role_ids.append(role_doc["_id"])
    if role_ids:
        role_docs = await db.module_role_permissions.find(
            {"roleId": {"$in": role_ids}}
        ).to_list(length=2000)
        for doc in role_docs:
            # New schema: one doc per role with modules[]
            modules_list = doc.get("modules")
            if isinstance(modules_list, list):
                for entry in modules_list:
                    m = entry.get("module")
                    if not isinstance(m, str):
                        continue
                    canonical = canonical_of.get(m.lower(), m.lower())
                    if canonical not in result:
                        result[canonical] = {a: False for a in CRUD_ACTIONS}
                    perms = _serialize_module_permissions(entry.get("permissions", {}))
                    any_allowed = False
                    for action, allowed in perms.items():
                        if allowed:
                            result[canonical][action] = True
                            any_allowed = True
                    if any_allowed:
                        result[canonical]["read"] = True
                continue
            # Legacy schema: one doc per (role,module)
            m = doc.get("module")
            if isinstance(m, str):
                canonical = canonical_of.get(m.lower(), m.lower())
                if canonical not in result:
                    result[canonical] = {a: False for a in CRUD_ACTIONS}
                perms = _serialize_module_permissions(doc.get("permissions", {}))
                any_allowed = False
                for action, allowed in perms.items():
                    if allowed:
                        result[canonical][action] = True
                        any_allowed = True
                if any_allowed:
                    result[canonical]["read"] = True

    return {"modulePermissions": result}


# ---------------------------------------------------------------------------
# User multi-role management
# ---------------------------------------------------------------------------


@router.put("/users/{user_id}/roles", response_model=dict)
async def set_user_roles(
    user_id: str,
    payload: Dict[str, List[str]],
    current_user: dict = Depends(get_current_user),
):
    """Replace the roles assigned to a user with the provided list of roleIds."""
    db = get_database()
    await ensure_module_permission(current_user, "users", "update")

    if not ObjectId.is_valid(user_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user ID"
        )

    target_oid = ObjectId(user_id)
    target_user = await db.users.find_one({"_id": target_oid})
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )

    role_ids_input = payload.get("roleIds") or payload.get("roles") or []
    if not isinstance(role_ids_input, list):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="roles/roleIds must be a list",
        )

    role_oids: List[ObjectId] = []
    for rid in role_ids_input:
        if isinstance(rid, str) and ObjectId.is_valid(rid):
            role_oids.append(ObjectId(rid))
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid role ID in list",
            )

    if role_oids:
        existing_roles = await db.roles.find({"_id": {"$in": role_oids}}).to_list(
            length=len(role_oids)
        )
        if len(existing_roles) != len(role_oids):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="One or more roles were not found",
            )

    await db.users.update_one(
        {"_id": target_oid},
        {
            "$set": {
                "roles": role_oids,
                "updatedAt": current_timestamp(),
            }
        },
    )

    updated_user = await db.users.find_one({"_id": target_oid})
    return await _serialize_user(db, updated_user)


# ---------------------------------------------------------------------------
# RBAC seed: roles, modules, and permissions
# ---------------------------------------------------------------------------


@router.post(
    "/setup/seed-rbac", response_model=dict, status_code=status.HTTP_201_CREATED
)
async def seed_rbac(_: dict = Depends(require_super_admin)):
    """
    Seed standard roles, modules, and role-based module permissions for a clean setup.
    Idempotent: safe to run multiple times.
    """
    db = get_database()

    # Upsert modules
    module_keys = [
        ("customers", "Customers"),
        ("products", "Products"),
        ("orders", "Orders"),
        ("tickets", "Tickets"),
        ("users", "Users Admin"),
        ("roles", "Roles Admin"),
        ("modules", "Modules Admin"),
    ]
    for key, name in module_keys:
        existing = await db.modules.find_one({"$or": [{"key": key}, {"name": name}]})
        now = current_timestamp()
        if not existing:
            await db.modules.insert_one(
                {
                    "key": key,
                    "name": name,
                    "description": f"{name} management",
                    "icon": None,
                    "isActive": True,
                    "createdAt": now,
                    "updatedAt": now,
                }
            )
        else:
            await db.modules.update_one(
                {"_id": existing["_id"]},
                {"$set": {"key": key, "name": name, "updatedAt": now}},
            )

    # Upsert roles
    role_specs = [
        ("SUPER_ADMIN", "All access", 100),
        ("ADMIN", "Administrative access to manage data", 80),
        ("MANAGER", "Manage core data", 60),
        ("EDITOR", "Edit core data", 40),
        ("VIEWER", "Read-only access", 20),
        ("SUPPORT", "Support team read access", 30),
    ]
    role_id_by_name: dict[str, ObjectId] = {}
    for name, description, hierarchy in role_specs:
        existing = await db.roles.find_one({"name": name})
        now = current_timestamp()
        if not existing:
            res = await db.roles.insert_one(
                {
                    "name": name,
                    "description": description,
                    "hierarchy": hierarchy,
                    "isActive": True,
                    "createdAt": now,
                    "updatedAt": now,
                }
            )
            role_id_by_name[name] = res.inserted_id
        else:
            role_id_by_name[name] = existing["_id"]
            await db.roles.update_one(
                {"_id": existing["_id"]},
                {
                    "$set": {
                        "description": description,
                        "hierarchy": hierarchy,
                        "isActive": True,
                        "updatedAt": now,
                    }
                },
            )

    # Build permissions
    all_modules = [k for k, _ in module_keys]
    resource_modules = ["customers", "products", "orders", "tickets"]
    admin_modules = ["users", "roles", "modules"]

    def perms(read=False, create=False, update=False, delete=False):
        return {
            "read": bool(read),
            "create": bool(create),
            "update": bool(update),
            "delete": bool(delete),
        }

    profile = {
        "SUPER_ADMIN": {m: perms(True, True, True, True) for m in all_modules},
        "ADMIN": {
            **{m: perms(True, True, True, True) for m in resource_modules},
            **{m: perms(True, False, False, False) for m in admin_modules},
        },
        "MANAGER": {
            **{m: perms(True, True, True, False) for m in resource_modules},
            **{m: perms(True, False, False, False) for m in admin_modules},
        },
        "EDITOR": {
            **{m: perms(True, False, True, False) for m in resource_modules},
            **{m: perms(True, False, False, False) for m in admin_modules},
        },
        "VIEWER": {m: perms(True, False, False, False) for m in resource_modules},
        "SUPPORT": {
            m: perms(True, False, False, False)
            for m in ["customers", "orders", "tickets"]
        },
    }

    # Upsert role permissions in new schema (single doc with modules[])
    for role_name, module_map in profile.items():
        rid = role_id_by_name.get(role_name)
        if not rid:
            continue
        modules_array = [{"module": m, "permissions": p} for m, p in module_map.items()]
        await db.module_role_permissions.replace_one(
            {"roleId": rid},
            {"roleId": rid, "modules": modules_array, "updatedAt": current_timestamp()},
            upsert=True,
        )

    return {
        "roles": list(role_id_by_name.keys()),
        "modules": all_modules,
        "message": "RBAC seeded",
    }
