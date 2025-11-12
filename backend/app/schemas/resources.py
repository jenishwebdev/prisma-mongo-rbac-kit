from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class ResourceItemBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1000)


class ResourceItemCreate(ResourceItemBase):
    pass


class ResourceItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1000)


class ResourceItem(ResourceItemBase):
    id: str
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None
