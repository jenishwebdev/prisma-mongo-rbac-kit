"""
Authentication and authorization utilities
"""

from typing import Dict, Iterable, List, Optional, Set, Tuple, Union

from bson import ObjectId
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.database import get_database
from app.core.security import decode_access_token

security = HTTPBearer()


async def get_current_user_id(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    """Get current user ID from JWT token"""
    token = credentials.credentials
    payload = decode_access_token(token)

    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
        )

    user_id: str = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
        )

    return user_id


async def get_current_user(user_id: str = Depends(get_current_user_id)):
    """Get current user from database"""
    db = get_database()
    user = await db.users.find_one({"_id": ObjectId(user_id)})

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    user["id"] = str(user["_id"])
    return user


def is_super_admin(user: dict) -> bool:
    """Check if user is super admin using roles array only (string role names)."""
    roles_value = user.get("roles")
    if isinstance(roles_value, list):
        for entry in roles_value:
            if isinstance(entry, str) and entry in ("SUPER_ADMIN", "main-admin"):
                return True
    return False


CRUD_ACTIONS = {"read", "create", "update", "delete"}
# Fallback default modules; real list is read from the database if available
DEFAULT_MODULES = [
    "users",
    "roles",
    "modules",
    "customers",
    "products",
    "orders",
    "tickets",
]

FEATURE_PERMISSION_ORDER = ["read", "create", "update", "delete"]
FEATURE_PERMISSION_SET = set(FEATURE_PERMISSION_ORDER)
DEFAULT_FEATURE_PERMISSIONS = FEATURE_PERMISSION_ORDER.copy()


def _normalize_permission_list(values: Optional[list[str]]) -> list[str]:
    if not values:
        return []
    normalized_set: Set[str] = set()
    for value in values:
        if not isinstance(value, str):
            continue
        value_lower = value.lower()
        if value_lower in FEATURE_PERMISSION_SET:
            normalized_set.add(value_lower)
    if normalized_set and "read" not in normalized_set:
        normalized_set.add("read")
    return [perm for perm in FEATURE_PERMISSION_ORDER if perm in normalized_set]


def _permissions_from_document(value) -> list[str]:
    if value is None:
        return DEFAULT_FEATURE_PERMISSIONS.copy()
    if isinstance(value, list):
        normalized = _normalize_permission_list(value)
        return normalized if normalized else DEFAULT_FEATURE_PERMISSIONS.copy()
    if isinstance(value, dict):
        normalized = [
            perm
            for perm, allowed in value.items()
            if allowed
            and isinstance(perm, str)
            and perm.lower() in FEATURE_PERMISSION_SET
        ]
        return (
            _normalize_permission_list(normalized)
            if normalized
            else DEFAULT_FEATURE_PERMISSIONS.copy()
        )
    return DEFAULT_FEATURE_PERMISSIONS.copy()


def _merge_permission_sets(target: Set[str], permissions: list[str]) -> None:
    if not permissions:
        return
    for perm in permissions:
        if perm in FEATURE_PERMISSION_SET:
            target.add(perm)
    if target and "read" not in target:
        target.add("read")


def _resolve_object_id(value) -> Optional[ObjectId]:
    if isinstance(value, ObjectId):
        return value
    if isinstance(value, str) and ObjectId.is_valid(value):
        return ObjectId(value)
    return None


def _resolve_user_object_id(user: dict) -> Optional[ObjectId]:
    user_object_id = user.get("_id")
    if isinstance(user_object_id, ObjectId):
        return user_object_id
    user_id_str = user.get("id")
    if user_id_str and ObjectId.is_valid(user_id_str):
        return ObjectId(user_id_str)
    return None


async def _get_all_modules(db) -> List[str]:
    """Return list of valid module identifiers (accept both 'name' and 'key')."""
    try:
        modules = (
            await db.modules.find({}, {"name": 1, "key": 1})
            .sort("name", 1)
            .to_list(length=1000)
        )
        ids: Set[str] = set()
        for m in modules:
            name_val = m.get("name")
            key_val = m.get("key")
            if isinstance(name_val, str):
                ids.add(name_val)
            if isinstance(key_val, str):
                ids.add(key_val)
        if ids:
            return list(ids)
        return DEFAULT_MODULES
    except Exception:
        return DEFAULT_MODULES


async def _is_valid_module(db, module: str) -> bool:
    modules = await _get_all_modules(db)
    return module in modules


async def _get_user_role_ids_and_names(
    db, user: dict
) -> Tuple[List[ObjectId], List[str]]:
    """Return (role_ids, role_names) for the user, supporting both new multi-role and legacy single role."""
    role_ids: List[ObjectId] = []
    role_names: List[str] = []

    # New multi-role field: roles can be ObjectId list or string ids
    roles_value = user.get("roles")
    if isinstance(roles_value, list):
        for entry in roles_value:
            if isinstance(entry, ObjectId):
                role_ids.append(entry)
            elif isinstance(entry, str):
                # Try as ObjectId string first; else treat as name
                if ObjectId.is_valid(entry):
                    role_ids.append(ObjectId(entry))
                else:
                    role_names.append(entry)

    # No legacy single-role fallback

    # Normalize names into ids if possible
    if role_names:
        existing_roles = await db.roles.find(
            {"name": {"$in": role_names}}, {"_id": 1, "name": 1}
        ).to_list(length=len(role_names))
        found_id_map = {
            r["name"]: r["_id"]
            for r in existing_roles
            if isinstance(r.get("_id"), ObjectId)
        }
        for name in role_names:
            role_id = found_id_map.get(name)
            if isinstance(role_id, ObjectId) and role_id not in role_ids:
                role_ids.append(role_id)

    # Resolve final role names for completeness
    final_role_names: List[str] = []
    if role_ids:
        roles = await db.roles.find({"_id": {"$in": role_ids}}, {"name": 1}).to_list(
            length=len(role_ids)
        )
        final_role_names = [
            r.get("name") for r in roles if isinstance(r.get("name"), str)
        ]
    else:
        final_role_names = role_names

    return role_ids, final_role_names


async def has_module_permission(user: dict, module: str, action: str) -> bool:
    if action not in CRUD_ACTIONS:
        raise ValueError(f"Invalid permission action: {action}")

    db = get_database()

    # Super admin by role name
    _, role_names = await _get_user_role_ids_and_names(db, user)
    if any(name in ("SUPER_ADMIN", "main-admin") for name in role_names):
        return True

    if not await _is_valid_module(db, module):
        return False

    # Direct per-user module overrides are disabled. Only role-based permissions apply.

    # Gather all assigned roles (multi-role aware) and union permissions
    role_ids, _ = await _get_user_role_ids_and_names(db, user)
    if not role_ids:
        return False

    # Resolve aliases for module (support matching by key or name)
    aliases: List[str] = []
    try:
        mod_doc = await db.modules.find_one(
            {"$or": [{"key": module}, {"name": module}]}, {"key": 1, "name": 1}
        )
        if mod_doc:
            name_val = mod_doc.get("name")
            key_val = mod_doc.get("key")
            for v in [module, name_val, key_val]:
                if isinstance(v, str):
                    aliases.append(v)
    except Exception:
        aliases.append(module)
    if not aliases:
        aliases = [module]
    aliases_lower = [a.lower() for a in aliases if isinstance(a, str)]

    # Try new schema: single doc per role with modules array referencing the module (by any alias)
    cursor_new = db.module_role_permissions.find(
        {
            "roleId": {"$in": role_ids},
            "modules.module": {"$in": aliases},
        }
    )
    role_docs_new = await cursor_new.to_list(length=1000)
    mod_lower = module.lower()
    for rd in role_docs_new:
        modules_list = rd.get("modules")
        if isinstance(modules_list, list):
            for entry in modules_list:
                m = entry.get("module")
                if isinstance(m, str) and (
                    m.lower() == mod_lower or m.lower() in aliases_lower
                ):
                    perms = entry.get("permissions", {})
                    # read is implied if any CRUD is granted
                    if action == "read":
                        if any(
                            bool(perms.get(a))
                            for a in ("read", "create", "update", "delete")
                        ):
                            return True
                    else:
                        if perms.get(action):
                            return True

    # Fallback legacy: many docs, one per (role,module)
    cursor_legacy = db.module_role_permissions.find(
        {
            "roleId": {"$in": role_ids},
            "module": {"$in": aliases},
        }
    )
    role_perms = await cursor_legacy.to_list(length=1000)
    for rp in role_perms:
        perms = rp.get("permissions", {})
        if action == "read":
            if any(bool(perms.get(a)) for a in ("read", "create", "update", "delete")):
                return True
        else:
            if perms.get(action):
                return True

    # Default deny if nothing grants it
    return False


async def ensure_module_permission(user: dict, module: str, action: str) -> None:
    if await has_module_permission(user, module, action):
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=f"Operation requires {action} permission for module '{module}'",
    )


async def _collect_feature_permission_set(
    user: dict, feature_object_id: ObjectId
) -> Set[str]:
    permission_set: Set[str] = set()

    if is_super_admin(user):
        return set(FEATURE_PERMISSION_ORDER)

    db = get_database()

    # Collect from all roles (multi-role aware)
    role_ids, _ = await _get_user_role_ids_and_names(db, user)
    if role_ids:
        role_assignments = await db.feature_role_assignments.find(
            {
                "featureId": feature_object_id,
                "roleId": {"$in": role_ids},
            }
        ).to_list(length=500)
        for assignment in role_assignments:
            permissions = _permissions_from_document(assignment.get("permissions"))
            _merge_permission_sets(permission_set, permissions)

    user_object_id = _resolve_user_object_id(user)
    if user_object_id:
        direct_assignments = await db.feature_user_assignments.find(
            {
                "userId": user_object_id,
                "featureId": feature_object_id,
            }
        ).to_list(length=200)
        for assignment in direct_assignments:
            permissions = _permissions_from_document(assignment.get("permissions"))
            _merge_permission_sets(permission_set, permissions)

    return permission_set


async def has_feature_permission(user: dict, feature_id, action: str) -> bool:
    action_lower = action.lower()
    if action_lower not in FEATURE_PERMISSION_SET:
        raise ValueError(f"Invalid feature permission: {action}")

    if is_super_admin(user):
        return True

    feature_object_id = _resolve_object_id(feature_id)
    if feature_object_id is None:
        return False

    permissions = await _collect_feature_permission_set(user, feature_object_id)
    return action_lower in permissions


async def has_any_feature_permission(user: dict, action: str) -> bool:
    action_lower = action.lower()
    if action_lower not in FEATURE_PERMISSION_SET:
        raise ValueError(f"Invalid feature permission: {action}")

    db = get_database()

    # Super admin by role name
    _, role_names = await _get_user_role_ids_and_names(db, user)
    if any(name in ("SUPER_ADMIN", "main-admin") for name in role_names):
        return True

    user_object_id = _resolve_user_object_id(user)
    if user_object_id:
        user_assignments = await db.feature_user_assignments.find(
            {"userId": user_object_id}
        ).to_list(length=1000)
        for assignment in user_assignments:
            permissions = _permissions_from_document(assignment.get("permissions"))
            if action_lower in permissions:
                return True

    role_ids, _ = await _get_user_role_ids_and_names(db, user)
    if role_ids:
        role_assignments = await db.feature_role_assignments.find(
            {"roleId": {"$in": role_ids}}
        ).to_list(length=1000)
        for assignment in role_assignments:
            permissions = _permissions_from_document(assignment.get("permissions"))
            if action_lower in permissions:
                return True

    return False


async def ensure_feature_permission(
    user: dict,
    action: str,
    feature_id: Optional[str] = None,
) -> None:
    action_lower = action.lower()
    if action_lower not in FEATURE_PERMISSION_SET:
        raise ValueError(f"Invalid feature permission: {action}")

    if await has_module_permission(user, "modules", action_lower):
        return

    if feature_id is not None and await has_feature_permission(
        user, feature_id, action_lower
    ):
        return

    if feature_id is None and await has_any_feature_permission(user, action_lower):
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=f"Operation requires {action_lower} permission for the requested feature",
    )


def require_module_permission(module: str, action: str):
    async def permission_checker(user: dict = Depends(get_current_user)):
        if await has_module_permission(user, module, action):
            return user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Operation requires {action} permission for module '{module}'",
        )

    return permission_checker


def require_role(required_role: str):
    """Create a dependency that requires a specific role"""

    async def role_checker(user: dict = Depends(get_current_user)):
        if is_super_admin(user):
            return user

        # Resolve role names for the user
        db = get_database()
        role_ids, role_names = await _get_user_role_ids_and_names(db, user)
        effective_names = set(role_names)
        if role_ids:
            roles = await db.roles.find(
                {"_id": {"$in": role_ids}}, {"name": 1}
            ).to_list(length=len(role_ids))
            for r in roles:
                if isinstance(r.get("name"), str):
                    effective_names.add(r.get("name"))

        if required_role not in effective_names:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"This resource requires {required_role} role.",
            )

        return user

    return role_checker


async def require_super_admin(user: dict = Depends(get_current_user)):
    """Require super admin role"""
    db = get_database()
    _, role_names = await _get_user_role_ids_and_names(db, user)
    if any(name in ("SUPER_ADMIN", "main-admin") for name in role_names):
        return user

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="This resource requires SUPER_ADMIN role",
    )
