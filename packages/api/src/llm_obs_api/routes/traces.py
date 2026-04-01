from datetime import datetime

from fastapi import APIRouter, HTTPException, Query

from llm_obs_api.db import get_collection
from llm_obs_api.models.trace import TraceListResponse, TraceDetailResponse, TraceStats
from llm_obs_api.services.trace_service import list_traces, get_trace, get_trace_stats

router = APIRouter(prefix="/traces")


@router.get("", response_model=TraceListResponse)
async def get_traces(
    project_id: str | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    start_time_gte: datetime | None = None,
    start_time_lte: datetime | None = None,
    has_error: bool | None = None,
    session_id: str | None = None,
    model_name: str | None = None,
    search: str | None = None,
):
    collection = get_collection()
    return await list_traces(
        collection,
        project_id=project_id,
        limit=limit,
        offset=offset,
        start_time_gte=start_time_gte,
        start_time_lte=start_time_lte,
        has_error=has_error,
        session_id=session_id,
        model_name=model_name,
        search=search,
    )


@router.get("/stats", response_model=TraceStats)
async def get_traces_stats(
    project_id: str | None = None,
    start_time_gte: datetime | None = None,
    start_time_lte: datetime | None = None,
    has_error: bool | None = None,
    session_id: str | None = None,
    search: str | None = None,
):
    collection = get_collection()
    return await get_trace_stats(
        collection,
        project_id=project_id,
        start_time_gte=start_time_gte,
        start_time_lte=start_time_lte,
        has_error=has_error,
        session_id=session_id,
        search=search,
    )


@router.get("/{trace_id}", response_model=TraceDetailResponse)
async def get_trace_detail(trace_id: str):
    collection = get_collection()
    result = await get_trace(collection, trace_id)
    if result is None:
        raise HTTPException(status_code=404, detail=f"Trace {trace_id} not found")
    return result
