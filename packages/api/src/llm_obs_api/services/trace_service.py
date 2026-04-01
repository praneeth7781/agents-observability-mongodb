"""Query logic for traces."""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from pymongo.asynchronous.collection import AsyncCollection

from llm_obs_api.db import get_collection
from llm_obs_api.models.span import SpanResponse
from llm_obs_api.models.trace import TraceListItem, TraceListResponse, TraceDetailResponse, TraceStats
from llm_obs_api.services.query_parser import parse_search_query


@dataclass
class CostConfigs:
    """Holds both exact and regex cost configs for efficient matching."""

    exact: dict[str, tuple[float, float]] = field(default_factory=dict)
    regex: list[tuple[re.Pattern[str], float, float]] = field(default_factory=list)

    def lookup(self, model_name: str) -> tuple[float, float] | None:
        """Return (input_cpt, output_cpt) for a model name, or None if no match."""
        if model_name in self.exact:
            return self.exact[model_name]
        for pattern, input_cpt, output_cpt in self.regex:
            if pattern.fullmatch(model_name):
                return (input_cpt, output_cpt)
        return None


async def _load_cost_configs() -> CostConfigs:
    """Load model cost configs from DB."""
    col = get_collection("model_costs")
    cursor = col.find({})
    docs = await cursor.to_list(length=500)

    configs = CostConfigs()
    for doc in docs:
        input_cpt = doc["input_cost_per_token"]
        output_cpt = doc["output_cost_per_token"]
        if doc.get("match_type") == "regex":
            try:
                compiled = re.compile(doc["model_name"])
                configs.regex.append((compiled, input_cpt, output_cpt))
            except re.error:
                pass  # skip invalid regex
        else:
            configs.exact[doc["model_name"]] = (input_cpt, output_cpt)
    return configs


async def _compute_cost_for_traces(
    collection: AsyncCollection,
    trace_ids: list[str],
    cost_configs: CostConfigs,
) -> float | None:
    """Compute total cost for a set of traces using token counts and model cost configs."""
    if not cost_configs.exact and not cost_configs.regex:
        return None

    pipeline = [
        {"$match": {
            "trace_id": {"$in": trace_ids},
            "llm.model_name": {"$exists": True},
        }},
        {"$group": {
            "_id": "$llm.model_name",
            "prompt_tokens": {"$sum": {"$ifNull": ["$llm.token_count.prompt", 0]}},
            "completion_tokens": {"$sum": {"$ifNull": ["$llm.token_count.completion", 0]}},
        }},
    ]
    agg_cursor = await collection.aggregate(pipeline)
    results = await agg_cursor.to_list(length=500)

    total_cost = 0.0
    has_any = False
    for row in results:
        model = row["_id"]
        if model:
            costs = cost_configs.lookup(model)
            if costs:
                input_cpt, output_cpt = costs
                total_cost += row["prompt_tokens"] * input_cpt + row["completion_tokens"] * output_cpt
                has_any = True

    return round(total_cost, 6) if has_any else None


async def _build_root_query(
    collection: AsyncCollection,
    *,
    project_id: str | None = None,
    start_time_gte: datetime | None = None,
    start_time_lte: datetime | None = None,
    has_error: bool | None = None,
    session_id: str | None = None,
    search: str | None = None,
) -> dict[str, Any] | None:
    """Build the MongoDB query for root spans with filters.

    Returns None if a structured search matched zero spans (empty result set).
    """
    query: dict[str, Any] = {"is_root": True}

    if project_id:
        query["project_id"] = project_id

    if start_time_gte or start_time_lte:
        time_filter: dict[str, Any] = {}
        if start_time_gte:
            time_filter["$gte"] = start_time_gte
        if start_time_lte:
            time_filter["$lte"] = start_time_lte
        query["start_time"] = time_filter

    if has_error is not None:
        query["has_error"] = has_error

    if session_id:
        query["session_id"] = session_id

    if search:
        structured = parse_search_query(search)
        if structured:
            matching_trace_ids = await _find_trace_ids_by_span_query(
                collection, structured
            )
            if not matching_trace_ids:
                return None
            query["trace_id"] = {"$in": matching_trace_ids}
        else:
            search_regex = {"$regex": search, "$options": "i"}
            query["$or"] = [
                {"name": search_regex},
                {"input.value": search_regex},
                {"output.value": search_regex},
                {"llm.model_name": search_regex},
                {"session_id": search_regex},
                {"trace_id": search_regex},
            ]

    return query


async def _find_trace_ids_by_span_query(
    collection: AsyncCollection,
    span_filter: dict[str, Any],
) -> list[str]:
    """Find distinct trace_ids where ANY span in the trace matches the filter."""
    pipeline = [
        {"$match": span_filter},
        {"$group": {"_id": "$trace_id"}},
        {"$limit": 1000},
    ]
    agg_cursor = await collection.aggregate(pipeline)
    results = await agg_cursor.to_list(length=1000)
    return [r["_id"] for r in results]


async def list_traces(
    collection: AsyncCollection,
    *,
    project_id: str | None = None,
    limit: int = 50,
    offset: int = 0,
    start_time_gte: datetime | None = None,
    start_time_lte: datetime | None = None,
    has_error: bool | None = None,
    session_id: str | None = None,
    model_name: str | None = None,
    search: str | None = None,
) -> TraceListResponse:
    """List traces by querying root spans."""
    query = await _build_root_query(
        collection,
        project_id=project_id,
        start_time_gte=start_time_gte,
        start_time_lte=start_time_lte,
        has_error=has_error,
        session_id=session_id,
        search=search,
    )
    if query is None:
        return TraceListResponse(traces=[], total=0, has_more=False)

    # Load cost configs for per-trace cost calculation
    cost_configs = await _load_cost_configs()

    # Count total matching
    total = await collection.count_documents(query)

    # Fetch root spans
    cursor = (
        collection.find(query)
        .sort("start_time", -1)
        .skip(offset)
        .limit(limit)
    )
    root_spans = await cursor.to_list(length=limit)

    # For each root span, get span count, token totals, and cost
    traces = []
    for root in root_spans:
        trace_id = root["trace_id"]

        pipeline = [
            {"$match": {"trace_id": trace_id}},
            {
                "$group": {
                    "_id": "$llm.model_name",
                    "span_count": {"$sum": 1},
                    "total_tokens": {"$sum": {"$ifNull": ["$llm.token_count.total", 0]}},
                    "prompt_tokens": {"$sum": {"$ifNull": ["$llm.token_count.prompt", 0]}},
                    "completion_tokens": {"$sum": {"$ifNull": ["$llm.token_count.completion", 0]}},
                }
            },
        ]
        agg_cursor = await collection.aggregate(pipeline)
        agg_result = await agg_cursor.to_list(length=100)

        span_count = sum(r["span_count"] for r in agg_result) if agg_result else 1
        total_tokens = sum(r["total_tokens"] for r in agg_result) if agg_result else 0

        # Compute cost from token counts and configs
        trace_cost = None
        if (cost_configs.exact or cost_configs.regex) and agg_result:
            cost = 0.0
            has_cost = False
            for row in agg_result:
                m = row["_id"]
                if m:
                    costs = cost_configs.lookup(m)
                    if costs:
                        input_cpt, output_cpt = costs
                        cost += row["prompt_tokens"] * input_cpt + row["completion_tokens"] * output_cpt
                        has_cost = True
            trace_cost = round(cost, 6) if has_cost else None

        # Pick first non-null model name
        model_names = [r["_id"] for r in agg_result if r["_id"]]
        model_name_val = model_names[0] if model_names else None

        traces.append(
            TraceListItem(
                trace_id=trace_id,
                root_span_name=root.get("name", "unknown"),
                start_time=root["start_time"],
                end_time=root.get("end_time", root["start_time"]),
                latency_ms=root.get("latency_ms", 0),
                span_count=span_count,
                total_tokens=total_tokens or None,
                model_name=model_name_val,
                total_cost=trace_cost,
                has_error=root.get("has_error", False),
                session_id=root.get("session_id"),
                status_code=root.get("status_code", "UNSET"),
            )
        )

    has_more = (offset + limit) < total
    return TraceListResponse(traces=traces, total=total, has_more=has_more)


async def get_trace(collection: AsyncCollection, trace_id: str) -> TraceDetailResponse | None:
    """Get all spans for a specific trace."""
    cursor = collection.find({"trace_id": trace_id}).sort("start_time", 1)
    spans_raw = await cursor.to_list(length=1000)

    if not spans_raw:
        return None

    spans = []
    total_tokens = 0
    for raw in spans_raw:
        raw.pop("_id", None)
        spans.append(SpanResponse(**raw))
        tc = (raw.get("llm") or {}).get("token_count", {})
        total_tokens += tc.get("total", 0) if tc else 0

    total_latency = None
    for raw in spans_raw:
        if raw.get("is_root"):
            total_latency = raw.get("latency_ms")
            break

    return TraceDetailResponse(
        trace_id=trace_id,
        spans=spans,
        total_latency_ms=total_latency,
        total_tokens=total_tokens or None,
        span_count=len(spans),
    )


async def get_trace_stats(
    collection: AsyncCollection,
    *,
    project_id: str | None = None,
    start_time_gte: datetime | None = None,
    start_time_lte: datetime | None = None,
    has_error: bool | None = None,
    session_id: str | None = None,
    search: str | None = None,
) -> TraceStats:
    """Compute aggregate stats (count, cost, P50, P99) across filtered traces."""
    query = await _build_root_query(
        collection,
        project_id=project_id,
        start_time_gte=start_time_gte,
        start_time_lte=start_time_lte,
        has_error=has_error,
        session_id=session_id,
        search=search,
    )
    if query is None:
        return TraceStats()

    # Get count and latency percentiles from root spans
    pipeline = [
        {"$match": query},
        {"$sort": {"latency_ms": 1}},
        {
            "$group": {
                "_id": None,
                "count": {"$sum": 1},
                "latencies": {"$push": "$latency_ms"},
                "trace_ids": {"$push": "$trace_id"},
            }
        },
    ]
    agg_cursor = await collection.aggregate(pipeline)
    agg_result = await agg_cursor.to_list(length=1)

    if not agg_result:
        return TraceStats()

    data = agg_result[0]
    count = data["count"]
    latencies = data["latencies"]
    trace_ids = data["trace_ids"]

    latency_p50 = _percentile(latencies, 0.50) if latencies else None
    latency_p99 = _percentile(latencies, 0.99) if latencies else None

    # Compute cost from token counts + model cost configs
    cost_configs = await _load_cost_configs()
    total_cost = await _compute_cost_for_traces(collection, trace_ids, cost_configs)

    return TraceStats(
        total_traces=count,
        total_cost=total_cost,
        latency_p50=round(latency_p50, 2) if latency_p50 is not None else None,
        latency_p99=round(latency_p99, 2) if latency_p99 is not None else None,
    )


def _percentile(sorted_values: list[float], p: float) -> float:
    """Compute the p-th percentile from a sorted list."""
    n = len(sorted_values)
    if n == 0:
        return 0.0
    if n == 1:
        return sorted_values[0]
    idx = p * (n - 1)
    lower = int(math.floor(idx))
    upper = int(math.ceil(idx))
    if lower == upper:
        return sorted_values[lower]
    frac = idx - lower
    return sorted_values[lower] * (1 - frac) + sorted_values[upper] * frac
