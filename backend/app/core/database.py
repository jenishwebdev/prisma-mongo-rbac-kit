"""
Database connection and utilities
"""

import urllib.parse

import certifi
from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings

# Parse MongoDB connection string
parsed_url = urllib.parse.urlparse(settings.DATABASE_URL)
if parsed_url.path:
    # Extract database name from path if present
    db_name = parsed_url.path.lstrip("/").split("/")[0] or settings.DATABASE_NAME
else:
    db_name = settings.DATABASE_NAME

# Create MongoDB client
tls_kwargs = {}

if parsed_url.scheme.startswith("mongodb+srv") or settings.DATABASE_URL.startswith(
    "mongodb+srv://"
):
    tls_kwargs["tlsCAFile"] = certifi.where()

client = AsyncIOMotorClient(settings.DATABASE_URL, **tls_kwargs)
database = client[db_name]


def get_database():
    """Get database instance"""
    return database


async def close_database():
    """Close database connection"""
    client.close()
