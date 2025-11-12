"""
Admin schemas
"""

from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

PERMISSION_ORDER: List[str] = ["read", "create", "update", "delete"]
PERMISSION_VALUES = set(PERMISSION_ORDER)
PermissionLiteral = Literal["read", "create", "update", "delete"]


def _normalize_permissions(values: list[str]) -> list[str]:
    if not values:
        return []

    normalized_set: set[str] = set()
    for value in values:
        value_lower = value.lower()
        if value_lower not in PERMISSION_VALUES:
            raise ValueError(
                "Invalid permission value. Allowed values are read, create, update, delete"
            )
        normalized_set.add(value_lower)

    if normalized_set and "read" not in normalized_set:
        normalized_set.add("read")

    return [perm for perm in PERMISSION_ORDER if perm in normalized_set]


class RoleCreate(BaseModel):
    name: str
    description: Optional[str] = None
    hierarchy: int

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        if len(value) < 1 or len(value) > 50:
            raise ValueError("Role name must be between 1 and 50 characters")
        return value

    @field_validator("hierarchy")
    @classmethod
    def validate_hierarchy(cls, value: int) -> int:
        if value < 0 or value > 1000:
            raise ValueError("Hierarchy must be between 0 and 1000")
        return value


class RoleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    hierarchy: Optional[int] = None
    is_active: Optional[bool] = None


class UserUpdate(BaseModel):
    role: str


class FeatureCreate(BaseModel):
    key: str
    name: str
    description: Optional[str] = None
    icon: Optional[str] = None
    is_active: bool = True

    @field_validator("key")
    @classmethod
    def validate_key(cls, value: str) -> str:
        if len(value) < 1 or len(value) > 100:
            raise ValueError("Feature key must be between 1 and 100 characters")
        normalized = value.replace("-", "").replace("_", "")
        if not normalized.islower() or not normalized.isalnum():
            raise ValueError(
                "Feature key must contain only lowercase letters, numbers, hyphens, and underscores"
            )
        return value


class FeatureUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    is_active: Optional[bool] = None


class FeatureRolePermission(BaseModel):
    role_id: str = Field(..., alias="roleId")
    permissions: list[PermissionLiteral] = Field(default_factory=list)

    model_config = ConfigDict(populate_by_name=True)

    @field_validator("permissions")
    @classmethod
    def validate_permissions(cls, values: list[str]) -> list[str]:
        return _normalize_permissions(values)


class FeatureRoleAssignment(BaseModel):
    role_permissions: list[FeatureRolePermission] = Field(
        default_factory=list, alias="rolePermissions"
    )

    model_config = ConfigDict(populate_by_name=True)


class FeatureUserPermission(BaseModel):
    feature_id: str = Field(..., alias="featureId")
    permissions: list[PermissionLiteral] = Field(default_factory=list)

    model_config = ConfigDict(populate_by_name=True)

    @field_validator("permissions")
    @classmethod
    def validate_permissions(cls, values: list[str]) -> list[str]:
        return _normalize_permissions(values)


class FeatureUserAssignment(BaseModel):
    feature_permissions: list[FeatureUserPermission] = Field(
        default_factory=list, alias="featurePermissions"
    )

    model_config = ConfigDict(populate_by_name=True)


class ModulePermissionFlags(BaseModel):
    read: bool = False
    create: bool = False
    update: bool = False
    delete: bool = False


class ModulePermissionEntry(BaseModel):
    module: str
    permissions: ModulePermissionFlags


class ModulePermissionsUpdate(BaseModel):
    module_permissions: list[ModulePermissionEntry] = Field(
        default_factory=list, alias="modulePermissions"
    )

    model_config = ConfigDict(populate_by_name=True)
