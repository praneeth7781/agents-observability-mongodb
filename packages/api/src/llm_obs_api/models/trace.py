"""Pydantic models for trace-level data."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from llm_obs_api.models.span import SpanResponse


class TraceListItem(BaseModel):
    """Summary of a trace for the list view."""

    trace_id: str
    root_span_name: str
    start_time: datetime
    end_time: datetime
    latency_ms: float
    span_count: int = 1
    total_tokens: int | None = None
    model_name: str | None = None
    total_cost: float | None = None
    has_error: bool = False
    session_id: str | None = None
    status_code: str = "UNSET"


class TraceDetailResponse(BaseModel):
    """Full trace with all its spans."""

    trace_id: str
    spans: list[SpanResponse]
    total_latency_ms: float | None = None
    total_tokens: int | None = None
    span_count: int = 0


class TraceListResponse(BaseModel):
    """Paginated trace list."""

    traces: list[TraceListItem]
    total: int
    has_more: bool = False
    next_cursor: str | None = None


class TraceStats(BaseModel):
    """Aggregate stats across filtered traces."""

    total_traces: int = 0
    total_cost: float | None = None
    latency_p50: float | None = None
    latency_p99: float | None = None
