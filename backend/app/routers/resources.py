from datetime import datetime
from typing import Any, Dict, List, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import ensure_module_permission, get_current_user
from app.core.database import get_database
from app.schemas.resources import (ResourceItem, ResourceItemCreate,
                                   ResourceItemUpdate)

router = APIRouter()


def _serialize_item(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": str(doc.get("_id")),
        "name": doc.get("name"),
        "description": doc.get("description"),
        "createdAt": doc.get("createdAt"),
        "updatedAt": doc.get("updatedAt"),
    }


async def _list_items(module: str, user: dict):
    db = get_database()
    await ensure_module_permission(user, module, "read")
    items = await db[module].find({}).sort("createdAt", -1).to_list(length=1000)
    return {"items": [_serialize_item(it) for it in items]}


async def _create_item(module: str, payload: ResourceItemCreate, user: dict):
    db = get_database()
    await ensure_module_permission(user, module, "create")
    doc = {
        "name": payload.name,
        "description": payload.description,
        "createdAt": datetime.utcnow(),
        "updatedAt": datetime.utcnow(),
    }
    result = await db[module].insert_one(doc)
    inserted = await db[module].find_one({"_id": result.inserted_id})
    return _serialize_item(inserted)


async def _get_item(module: str, item_id: str, user: dict):
    db = get_database()
    await ensure_module_permission(user, module, "read")
    if not ObjectId.is_valid(item_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid item ID"
        )
    doc = await db[module].find_one({"_id": ObjectId(item_id)})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return _serialize_item(doc)


async def _update_item(
    module: str, item_id: str, payload: ResourceItemUpdate, user: dict
):
    db = get_database()
    await ensure_module_permission(user, module, "update")
    if not ObjectId.is_valid(item_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid item ID"
        )
    fields: Dict[str, Any] = {}
    if payload.name is not None:
        fields["name"] = payload.name
    if payload.description is not None:
        fields["description"] = payload.description
    if fields:
        fields["updatedAt"] = datetime.utcnow()
        await db[module].update_one({"_id": ObjectId(item_id)}, {"$set": fields})
    updated = await db[module].find_one({"_id": ObjectId(item_id)})
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return _serialize_item(updated)


async def _delete_item(module: str, item_id: str, user: dict):
    db = get_database()
    await ensure_module_permission(user, module, "delete")
    if not ObjectId.is_valid(item_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid item ID"
        )
    await db[module].delete_one({"_id": ObjectId(item_id)})
    return {"message": "Deleted"}


# Customers
@router.get("/customers", response_model=dict)
async def list_customers(user: dict = Depends(get_current_user)):
    return await _list_items("customers", user)


@router.post(
    "/customers", response_model=ResourceItem, status_code=status.HTTP_201_CREATED
)
async def create_customer(
    payload: ResourceItemCreate, user: dict = Depends(get_current_user)
):
    return await _create_item("customers", payload, user)


@router.get("/customers/{item_id}", response_model=ResourceItem)
async def get_customer(item_id: str, user: dict = Depends(get_current_user)):
    return await _get_item("customers", item_id, user)


@router.put("/customers/{item_id}", response_model=ResourceItem)
async def update_customer(
    item_id: str, payload: ResourceItemUpdate, user: dict = Depends(get_current_user)
):
    return await _update_item("customers", item_id, payload, user)


@router.delete("/customers/{item_id}", response_model=dict)
async def delete_customer(item_id: str, user: dict = Depends(get_current_user)):
    return await _delete_item("customers", item_id, user)


# Products
@router.get("/products", response_model=dict)
async def list_products(user: dict = Depends(get_current_user)):
    return await _list_items("products", user)


@router.post(
    "/products", response_model=ResourceItem, status_code=status.HTTP_201_CREATED
)
async def create_product(
    payload: ResourceItemCreate, user: dict = Depends(get_current_user)
):
    return await _create_item("products", payload, user)


@router.get("/products/{item_id}", response_model=ResourceItem)
async def get_product(item_id: str, user: dict = Depends(get_current_user)):
    return await _get_item("products", item_id, user)


@router.put("/products/{item_id}", response_model=ResourceItem)
async def update_product(
    item_id: str, payload: ResourceItemUpdate, user: dict = Depends(get_current_user)
):
    return await _update_item("products", item_id, payload, user)


@router.delete("/products/{item_id}", response_model=dict)
async def delete_product(item_id: str, user: dict = Depends(get_current_user)):
    return await _delete_item("products", item_id, user)


# Orders
@router.get("/orders", response_model=dict)
async def list_orders(user: dict = Depends(get_current_user)):
    return await _list_items("orders", user)


@router.post(
    "/orders", response_model=ResourceItem, status_code=status.HTTP_201_CREATED
)
async def create_order(
    payload: ResourceItemCreate, user: dict = Depends(get_current_user)
):
    return await _create_item("orders", payload, user)


@router.get("/orders/{item_id}", response_model=ResourceItem)
async def get_order(item_id: str, user: dict = Depends(get_current_user)):
    return await _get_item("orders", item_id, user)


@router.put("/orders/{item_id}", response_model=ResourceItem)
async def update_order(
    item_id: str, payload: ResourceItemUpdate, user: dict = Depends(get_current_user)
):
    return await _update_item("orders", item_id, payload, user)


@router.delete("/orders/{item_id}", response_model=dict)
async def delete_order(item_id: str, user: dict = Depends(get_current_user)):
    return await _delete_item("orders", item_id, user)


# Tickets
@router.get("/tickets", response_model=dict)
async def list_tickets(user: dict = Depends(get_current_user)):
    return await _list_items("tickets", user)


@router.post(
    "/tickets", response_model=ResourceItem, status_code=status.HTTP_201_CREATED
)
async def create_ticket(
    payload: ResourceItemCreate, user: dict = Depends(get_current_user)
):
    return await _create_item("tickets", payload, user)


@router.get("/tickets/{item_id}", response_model=ResourceItem)
async def get_ticket(item_id: str, user: dict = Depends(get_current_user)):
    return await _get_item("tickets", item_id, user)


@router.put("/tickets/{item_id}", response_model=ResourceItem)
async def update_ticket(
    item_id: str, payload: ResourceItemUpdate, user: dict = Depends(get_current_user)
):
    return await _update_item("tickets", item_id, payload, user)


@router.delete("/tickets/{item_id}", response_model=dict)
async def delete_ticket(item_id: str, user: dict = Depends(get_current_user)):
    return await _delete_item("tickets", item_id, user)
