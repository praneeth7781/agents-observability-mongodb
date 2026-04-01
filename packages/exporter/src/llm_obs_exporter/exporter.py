"""MongoDB SpanExporter for OpenInference LLM traces.

Implements the OpenTelemetry SpanExporter interface to write spans to MongoDB.
Reconstructs flattened OpenInference attributes into nested document structures.
"""

from __future__ import annotations

import logging
import typing
from datetime import datetime, timezone

from opentelemetry.sdk.trace import ReadableSpan
from opentelemetry.sdk.trace.export import SpanExporter, SpanExportResult
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from llm_obs_exporter.attribute_parser import reconstruct_span_attributes
from llm_obs_exporter.config import ExporterConfig

logger = logging.getLogger(__name__)


class MongoDBSpanExporter(SpanExporter):
    """Exports OpenTelemetry spans to MongoDB with OpenInference attribute reconstruction."""

    def __init__(
        self,
        connection_string: str | None = None,
        database: str | None = None,
        collection: str | None = None,
        config: ExporterConfig | None = None,
    ):
        cfg = config or ExporterConfig(
            connection_string=connection_string,
            database=database,
            collection=collection,
        )

        self._client = MongoClient(
            cfg.connection_string,
            maxPoolSize=50,
            minPoolSize=5,
            maxIdleTimeMS=30000,
            connectTimeoutMS=5000,
            socketTimeoutMS=10000,
            serverSelectionTimeoutMS=5000,
            w=1,
            retryWrites=True,
            compressors=["zstd", "snappy"],
            appName="llm-trace-exporter",
        )
        self._collection = self._client[cfg.database][cfg.collection]
        self._project_name = cfg.project_name
        self._stopped = False

    def export(self, spans: typing.Sequence[ReadableSpan]) -> SpanExportResult:
        """Export a batch of spans to MongoDB. Never raises exceptions."""
        if self._stopped:
            return SpanExportResult.FAILURE

        try:
            docs = [self._span_to_doc(s) for s in spans]
            if docs:
                self._collection.insert_many(docs, ordered=False)
            return SpanExportResult.SUCCESS
        except PyMongoError:
            logger.exception("Failed to export %d spans to MongoDB", len(spans))
            return SpanExportResult.FAILURE
        except Exception:
            logger.exception("Unexpected error in span export")
            return SpanExportResult.FAILURE

    def shutdown(self) -> None:
        """Shut down the exporter and close the MongoDB connection."""
        self._stopped = True
        self._client.close()

    def force_flush(self, timeout_millis: int = 30000) -> bool:
        """No-op since MongoDB writes are synchronous in export()."""
        return True

    def _span_to_doc(self, span: ReadableSpan) -> dict:
        """Convert a ReadableSpan to a MongoDB document."""
        ctx = span.get_span_context()
        attrs = dict(span.attributes) if span.attributes else {}

        start_dt = datetime.fromtimestamp(span.start_time / 1e9, tz=timezone.utc)
        end_dt = datetime.fromtimestamp(span.end_time / 1e9, tz=timezone.utc)
        latency_ms = (span.end_time - span.start_time) / 1e6

        # Reconstruct OpenInference attributes into nested structure
        reconstructed = reconstruct_span_attributes(attrs)

        # Build the document
        doc = {
            "project_id": self._project_name,
            "trace_id": format(ctx.trace_id, "032x"),
            "span_id": format(ctx.span_id, "016x"),
            "parent_span_id": format(span.parent.span_id, "016x") if span.parent else None,
            "name": span.name,
            "span_kind": reconstructed.pop("span_kind", "CHAIN"),
            "start_time": start_dt,
            "end_time": end_dt,
            "latency_ms": round(latency_ms, 2),
            "status_code": span.status.status_code.name,
            "status_message": span.status.description,
            # Promoted fields from reconstructed attributes
            "input": reconstructed.pop("input", None),
            "output": reconstructed.pop("output", None),
            "llm": reconstructed.pop("llm", None),
            "retrieval": reconstructed.pop("retrieval", None),
            "embedding": reconstructed.pop("embedding", None),
            "tool": reconstructed.pop("tool", None),
            "session_id": reconstructed.pop("session_id", None),
            "user_id": reconstructed.pop("user_id", None),
            "metadata": reconstructed.pop("metadata", None),
            "tags": reconstructed.pop("tags", None),
            # Events (exceptions etc.)
            "events": [
                {
                    "name": e.name,
                    "timestamp": datetime.fromtimestamp(
                        e.timestamp / 1e9, tz=timezone.utc
                    ),
                    "attributes": dict(e.attributes) if e.attributes else {},
                }
                for e in span.events
            ],
            # Resource info
            "resource": dict(span.resource.attributes) if span.resource else {},
            # Computed fields for indexing
            "is_root": span.parent is None,
            "has_error": span.status.status_code.name == "ERROR",
            "created_at": end_dt,
        }

        # Remove None values to keep documents clean
        return {k: v for k, v in doc.items() if v is not None}
