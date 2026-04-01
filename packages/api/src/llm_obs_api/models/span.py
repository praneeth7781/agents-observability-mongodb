"""Pydantic models for span documents."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class TokenCount(BaseModel):
    prompt: int | None = None
    completion: int | None = None
    total: int | None = None
    prompt_details: dict[str, Any] | None = None
    completion_details: dict[str, Any] | None = None


class LLMCost(BaseModel):
    prompt: float | None = None
    completion: float | None = None
    total: float | None = None


class ToolCallFunction(BaseModel):
    name: str
    arguments: str | None = None


class ToolCall(BaseModel):
    id: str | None = None
    function: ToolCallFunction | None = None


class Message(BaseModel):
    role: str
    content: str | None = None
    name: str | None = None
    tool_calls: list[ToolCall] | None = None


class LLMData(BaseModel):
    model_name: str | None = None
    system: str | None = None
    provider: str | None = None
    invocation_parameters: str | None = None
    input_messages: list[Message] | None = None
    output_messages: list[Message] | None = None
    token_count: TokenCount | None = None
    cost: LLMCost | None = None
    tools: list[dict[str, Any]] | None = None


class RetrievalDocument(BaseModel):
    id: str | None = None
    content: str | None = None
    score: float | None = None
    metadata: str | dict | None = None


class RetrievalData(BaseModel):
    documents: list[RetrievalDocument] | None = None


class ToolData(BaseModel):
    name: str | None = None
    description: str | None = None
    parameters: str | None = None


class IOData(BaseModel):
    value: str | None = None
    mime_type: str | None = None


class SpanEvent(BaseModel):
    name: str
    timestamp: datetime | None = None
    attributes: dict[str, Any] = Field(default_factory=dict)


class SpanResponse(BaseModel):
    """Full span document returned from the API."""

    trace_id: str
    span_id: str
    parent_span_id: str | None = None
    name: str
    span_kind: str = "CHAIN"
    start_time: datetime
    end_time: datetime
    latency_ms: float
    status_code: str = "UNSET"
    status_message: str | None = None
    input: IOData | None = None
    output: IOData | None = None
    llm: LLMData | None = None
    retrieval: RetrievalData | None = None
    embedding: dict[str, Any] | None = None
    tool: ToolData | None = None
    session_id: str | None = None
    user_id: str | None = None
    metadata: dict[str, Any] | str | None = None
    tags: list[str] | None = None
    events: list[SpanEvent] = Field(default_factory=list)
    resource: dict[str, Any] = Field(default_factory=dict)
    is_root: bool = False
    has_error: bool = False

    model_config = {"from_attributes": True}


class SpanListResponse(BaseModel):
    """Paginated span list."""

    spans: list[SpanResponse]
    total: int
    has_more: bool = False
