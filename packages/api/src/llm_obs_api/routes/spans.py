from datetime import datetime

from fastapi import APIRouter, Query

from llm_obs_api.db import get_collection
from llm_obs_api.models.span import SpanListResponse
from llm_obs_api.services.span_service import list_spans

router = APIRouter(prefix="/spans")


@router.get("", response_model=SpanListResponse)
async def get_spans(
    project_id: str | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    span_kind: str | None = None,
    status_code: str | None = None,
    model_name: str | None = None,
    session_id: str | None = None,
    has_error: bool | None = None,
    start_time_gte: datetime | None = None,
    start_time_lte: datetime | None = None,
):
    collection = get_collection()
    spans, total = await list_spans(
        collection,
        limit=limit,
        offset=offset,
        project_id=project_id,
        span_kind=span_kind,
        status_code=status_code,
        model_name=model_name,
        session_id=session_id,
        has_error=has_error,
        start_time_gte=start_time_gte,
        start_time_lte=start_time_lte,
    )
    return SpanListResponse(
        spans=spans,
        total=total,
        has_more=(offset + limit) < total,
    )
