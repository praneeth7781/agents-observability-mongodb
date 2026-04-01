"""Tests for the MongoDBSpanExporter._span_to_doc conversion.

Uses mock ReadableSpan objects to test the conversion without needing MongoDB.
"""

import sys
import os
from datetime import datetime, timezone
from unittest.mock import MagicMock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from llm_obs_exporter.exporter import MongoDBSpanExporter


def _make_mock_span(
    trace_id: int = 0xB51058883C02F880111C959F3AA786A2,
    span_id: int = 0xB2FA4C39F5F35E13,
    parent_span_id: int | None = 0x7EB5DF0046C77CD2,
    name: str = "ChatOpenAI",
    start_time_ns: int = 1715204771_480_000_000,
    end_time_ns: int = 1715204795_368_000_000,
    status_code_name: str = "OK",
    status_description: str | None = None,
    attributes: dict | None = None,
    events: tuple = (),
    resource_attrs: dict | None = None,
) -> MagicMock:
    """Create a mock ReadableSpan with the given properties."""
    span = MagicMock()

    # SpanContext
    ctx = MagicMock()
    ctx.trace_id = trace_id
    ctx.span_id = span_id
    span.get_span_context.return_value = ctx

    # Parent
    if parent_span_id is not None:
        parent = MagicMock()
        parent.span_id = parent_span_id
        span.parent = parent
    else:
        span.parent = None

    span.name = name
    span.start_time = start_time_ns
    span.end_time = end_time_ns

    # Status
    status = MagicMock()
    status.status_code.name = status_code_name
    status.description = status_description
    span.status = status

    span.attributes = attributes or {}
    span.events = events

    # Resource
    resource = MagicMock()
    resource.attributes = resource_attrs or {"service.name": "test-service"}
    span.resource = resource

    return span


class TestSpanToDoc:
    """Test MongoDBSpanExporter._span_to_doc without connecting to MongoDB."""

    def setup_method(self):
        """Create exporter instance but mock the MongoDB client."""
        # We'll access _span_to_doc directly, bypassing __init__
        self.exporter = object.__new__(MongoDBSpanExporter)

    def test_basic_span_conversion(self):
        span = _make_mock_span(
            attributes={
                "openinference.span.kind": "LLM",
                "llm.model_name": "gpt-4",
                "input.value": "hello",
                "output.value": "hi there",
            }
        )
        doc = self.exporter._span_to_doc(span)

        assert doc["trace_id"] == "b51058883c02f880111c959f3aa786a2"
        assert doc["span_id"] == "b2fa4c39f5f35e13"
        assert doc["parent_span_id"] == "7eb5df0046c77cd2"
        assert doc["name"] == "ChatOpenAI"
        assert doc["span_kind"] == "LLM"
        assert doc["status_code"] == "OK"
        assert doc["is_root"] is False
        assert doc["has_error"] is False

    def test_root_span(self):
        span = _make_mock_span(parent_span_id=None)
        doc = self.exporter._span_to_doc(span)

        assert "parent_span_id" not in doc  # None values are stripped
        assert doc["is_root"] is True

    def test_error_span(self):
        span = _make_mock_span(
            status_code_name="ERROR",
            status_description="Connection refused",
            attributes={"openinference.span.kind": "CHAIN"},
        )
        doc = self.exporter._span_to_doc(span)

        assert doc["has_error"] is True
        assert doc["status_code"] == "ERROR"
        assert doc["status_message"] == "Connection refused"

    def test_timestamps_converted_to_datetime(self):
        span = _make_mock_span(
            start_time_ns=1715204771_480_000_000,
            end_time_ns=1715204795_368_000_000,
        )
        doc = self.exporter._span_to_doc(span)

        assert isinstance(doc["start_time"], datetime)
        assert isinstance(doc["end_time"], datetime)
        assert doc["start_time"].tzinfo == timezone.utc
        assert doc["end_time"].tzinfo == timezone.utc

    def test_latency_computed(self):
        span = _make_mock_span(
            start_time_ns=1_000_000_000,  # 1s
            end_time_ns=3_500_000_000,    # 3.5s
        )
        doc = self.exporter._span_to_doc(span)
        assert doc["latency_ms"] == 2500.0

    def test_llm_attributes_reconstructed(self):
        span = _make_mock_span(
            attributes={
                "openinference.span.kind": "LLM",
                "llm.model_name": "gpt-4-turbo",
                "llm.input_messages.0.message.role": "user",
                "llm.input_messages.0.message.content": "What is 2+2?",
                "llm.output_messages.0.message.role": "assistant",
                "llm.output_messages.0.message.content": "4",
                "llm.token_count.prompt": 10,
                "llm.token_count.completion": 5,
                "llm.token_count.total": 15,
            }
        )
        doc = self.exporter._span_to_doc(span)

        assert doc["llm"]["model_name"] == "gpt-4-turbo"
        assert len(doc["llm"]["input_messages"]) == 1
        assert doc["llm"]["input_messages"][0]["role"] == "user"
        assert doc["llm"]["output_messages"][0]["content"] == "4"
        assert doc["llm"]["token_count"]["total"] == 15

    def test_events_converted(self):
        exc_event = MagicMock()
        exc_event.name = "exception"
        exc_event.timestamp = 1715204780_000_000_000
        exc_event.attributes = {
            "exception.type": "ValueError",
            "exception.message": "bad input",
            "exception.stacktrace": "Traceback...",
        }

        span = _make_mock_span(events=(exc_event,))
        doc = self.exporter._span_to_doc(span)

        assert len(doc["events"]) == 1
        evt = doc["events"][0]
        assert evt["name"] == "exception"
        assert isinstance(evt["timestamp"], datetime)
        assert evt["attributes"]["exception.type"] == "ValueError"

    def test_resource_included(self):
        span = _make_mock_span(resource_attrs={"service.name": "my-llm-app"})
        doc = self.exporter._span_to_doc(span)
        assert doc["resource"]["service.name"] == "my-llm-app"

    def test_none_values_stripped(self):
        """Fields with None values should not appear in the document."""
        span = _make_mock_span(
            parent_span_id=None,
            status_description=None,
            attributes={"openinference.span.kind": "CHAIN"},
        )
        doc = self.exporter._span_to_doc(span)

        assert "parent_span_id" not in doc
        assert "status_message" not in doc
        assert "llm" not in doc
        assert "retrieval" not in doc
        assert "tool" not in doc
        assert "session_id" not in doc

    def test_session_and_metadata_promoted(self):
        span = _make_mock_span(
            attributes={
                "openinference.span.kind": "CHAIN",
                "session.id": "sess-123",
                "user.id": "user-456",
                "metadata": '{"env": "prod"}',
                "tag.tags": ["test"],
            }
        )
        doc = self.exporter._span_to_doc(span)

        assert doc["session_id"] == "sess-123"
        assert doc["user_id"] == "user-456"
        assert doc["metadata"] == {"env": "prod"}
        assert doc["tags"] == ["test"]
