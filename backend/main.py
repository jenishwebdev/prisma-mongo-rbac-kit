"""
FastAPI Backend for Auth RBAC Application
Main application entry point
"""

from datetime import datetime
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.database import get_database
from app.routers import admin as admin_router
from app.routers import auth as auth_router
from app.routers import resources as resources_router

app = FastAPI(
    title="Auth RBAC API",
    description="FastAPI backend for role-based access control application",
    version="1.0.0",
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Uniform error handlers so clients always get an 'error' field


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException):
    detail = exc.detail
    message = None
    if isinstance(detail, str):
        message = detail
    elif isinstance(detail, list) and detail:
        # Pydantic error list
        first = detail[0]
        if isinstance(first, dict) and isinstance(first.get("msg"), str):
            message = first.get("msg")
    if not message:
        message = str(detail) if detail else "Request failed"
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": message, "status": exc.status_code, "detail": detail},
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError):
    detail = exc.errors()
    message = (
        detail[0].get("msg")
        if detail and isinstance(detail[0], dict)
        else "Validation error"
    )
    return JSONResponse(
        status_code=422, content={"error": message, "status": 422, "detail": detail}
    )


# Include routers
app.include_router(auth_router.router, prefix="/api/auth", tags=["auth"])
app.include_router(admin_router.router, prefix="/api/admin", tags=["admin"])
app.include_router(resources_router.router, prefix="/api/resources", tags=["resources"])


@app.get("/")
async def root():
    return {"message": "Auth RBAC API", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.on_event("startup")
async def ensure_core_modules_on_startup():
    """
    Idempotently backfill core modules so RBAC works out-of-the-box
    even before running the explicit seed endpoint.
    """
    db = get_database()
    module_specs = [
        ("customers", "Customers"),
        ("products", "Products"),
        ("orders", "Orders"),
        ("tickets", "Tickets"),
        ("users", "Users Admin"),
        ("roles", "Roles Admin"),
        ("modules", "Modules Admin"),
    ]
    now = datetime.utcnow()
    for key, name in module_specs:
        existing = await db.modules.find_one({"$or": [{"key": key}, {"name": name}]})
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
