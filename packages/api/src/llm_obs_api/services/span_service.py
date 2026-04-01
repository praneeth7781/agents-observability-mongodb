"""Query logic for individual spans."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pymongo.asynchronous.collection import AsyncCollection

from llm_obs_api.models.span import SpanResponse


async def list_spans(
    collection: AsyncCollection,
    *,
    limit: int = 50,
    offset: int = 0,
    project_id: str | None = None,
    span_kind: str | None = None,
    status_code: str | None = None,
    model_name: str | None = None,
    session_id: str | None = None,
    has_error: bool | None = None,
    start_time_gte: datetime | None = None,
    start_time_lte: datetime | None = None,
) -> tuple[list[SpanResponse], int]:
    """List spans with filtering."""
    query: dict[str, Any] = {}

    if project_id:
        query["project_id"] = project_id

    if span_kind:
        query["span_kind"] = span_kind
    if status_code:
        query["status_code"] = status_code
    if model_name:
        query["llm.model_name"] = model_name
    if session_id:
        query["session_id"] = session_id
    if has_error is not None:
        query["has_error"] = has_error

    if start_time_gte or start_time_lte:
        time_filter: dict[str, Any] = {}
        if start_time_gte:
            time_filter["$gte"] = start_time_gte
        if start_time_lte:
            time_filter["$lte"] = start_time_lte
        query["start_time"] = time_filter

    total = await collection.count_documents(query)

    cursor = (
        collection.find(query)
        .sort("start_time", -1)
        .skip(offset)
        .limit(limit)
    )
    raw_spans = await cursor.to_list(length=limit)

    spans = []
    for raw in raw_spans:
        raw.pop("_id", None)
        spans.append(SpanResponse(**raw))

    return spans, total
