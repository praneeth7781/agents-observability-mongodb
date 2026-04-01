"""MongoDB schema setup: indexes for the spans collection."""

from __future__ import annotations

import logging

from pymongo import ASCENDING, DESCENDING
from pymongo.collection import Collection

logger = logging.getLogger(__name__)

# All indexes for the spans collection.
# Each entry: (index_spec, kwargs)
INDEXES = [
    # Trace reconstruction: fetch all spans for a trace, sorted by time
    ([("trace_id", ASCENDING), ("start_time", ASCENDING)], {}),
    # Trace listing: root spans sorted by most recent
    ([("is_root", ASCENDING), ("start_time", DESCENDING)], {}),
    # Project-scoped trace listing
    ([("project_id", ASCENDING), ("is_root", ASCENDING), ("start_time", DESCENDING)], {}),
    # Filter by span kind
    ([("span_kind", ASCENDING), ("start_time", DESCENDING)], {}),
    # Error queries
    ([("status_code", ASCENDING), ("start_time", DESCENDING)], {}),
    # Model filtering
    ([("llm.model_name", ASCENDING), ("start_time", DESCENDING)], {}),
    # Session view
    ([("session_id", ASCENDING), ("start_time", ASCENDING)], {}),
    # 30-day TTL
    ([("created_at", ASCENDING)], {"expireAfterSeconds": 2592000}),
]


def ensure_indexes(collection: Collection) -> None:
    """Create all required indexes idempotently.

    Safe to call multiple times — MongoDB's create_index is a no-op
    if the index already exists with the same spec.
    """
    for index_spec, kwargs in INDEXES:
        try:
            collection.create_index(index_spec, **kwargs)
        except Exception:
            logger.exception("Failed to create index %s", index_spec)
            raise

    logger.info("Ensured %d indexes on %s", len(INDEXES), collection.full_name)
