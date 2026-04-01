"""MongoDB async client lifecycle management."""

from __future__ import annotations

from pymongo import AsyncMongoClient
from pymongo.asynchronous.collection import AsyncCollection
from pymongo.asynchronous.database import AsyncDatabase

_client: AsyncMongoClient | None = None
_db: AsyncDatabase | None = None


async def connect(uri: str, db_name: str) -> None:
    global _client, _db
    print(f"[DEBUG] Connecting to MongoDB: {uri} (db: {db_name})")
    _client = AsyncMongoClient(uri)
    _db = _client[db_name]


async def disconnect() -> None:
    global _client, _db
    if _client:
        _client.close()
    _client = None
    _db = None


def get_db() -> AsyncDatabase:
    assert _db is not None, "Database not connected. Call connect() first."
    return _db


def get_collection(name: str = "spans") -> AsyncCollection:
    return get_db()[name]
