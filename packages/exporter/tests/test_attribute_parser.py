"""Exhaustive tests for attribute_parser.py — the highest-risk component."""

import sys
import os

# Add src and tests to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))
sys.path.insert(0, os.path.join(os.path.dirname(__file__)))

from llm_obs_exporter.attribute_parser import unflatten_attributes, reconstruct_span_attributes
from fixtures.sample_spans import (
    empty_attributes,
    simple_chain_span,
    llm_span_single_message,
    llm_span_multi_turn,
    llm_span_with_tool_calls,
    tool_span,
    retriever_span,
    embedding_span,
    span_with_session_and_metadata,
    llm_span_with_token_details,
    mixed_full_span,
)


# =====================================================================
# Tests for unflatten_attributes (low-level)
# =====================================================================


class TestUnflattenAttributes:
    def test_empty(self):
        assert unflatten_attributes({}) == {}

    def test_single_scalar(self):
        result = unflatten_attributes({"input.value": "hello"})
        assert result == {"input": {"value": "hello"}}

    def test_multiple_scalars_same_prefix(self):
        result = unflatten_attributes({
            "input.value": "hello",
            "input.mime_type": "text/plain",
        })
        assert result == {"input": {"value": "hello", "mime_type": "text/plain"}}

    def test_different_prefixes(self):
        result = unflatten_attributes({
            "input.value": "in",
            "output.value": "out",
        })
        assert result == {"input": {"value": "in"}, "output": {"value": "out"}}

    def test_single_indexed_item(self):
        result = unflatten_attributes({
            "llm.input_messages.0.message.role": "user",
            "llm.input_messages.0.message.content": "hi",
        })
        assert result == {
            "llm": {
                "input_messages": [
                    {"message": {"role": "user", "content": "hi"}}
                ]
            }
        }

    def test_multiple_indexed_items(self):
        result = unflatten_attributes({
            "llm.input_messages.0.message.role": "system",
            "llm.input_messages.0.message.content": "Be helpful.",
            "llm.input_messages.1.message.role": "user",
            "llm.input_messages.1.message.content": "Hello",
        })
        messages = result["llm"]["input_messages"]
        assert len(messages) == 2
        assert messages[0]["message"]["role"] == "system"
        assert messages[1]["message"]["role"] == "user"

    def test_nested_arrays_tool_calls(self):
        """Tool calls nested within messages — the deepest nesting pattern."""
        result = unflatten_attributes({
            "llm.output_messages.0.message.role": "assistant",
            "llm.output_messages.0.message.tool_calls.0.tool_call.function.name": "search",
            "llm.output_messages.0.message.tool_calls.0.tool_call.id": "call_1",
        })
        msg = result["llm"]["output_messages"][0]["message"]
        assert msg["role"] == "assistant"
        tc = msg["tool_calls"][0]["tool_call"]
        assert tc["function"]["name"] == "search"
        assert tc["id"] == "call_1"

    def test_sparse_indexes(self):
        """Index 0 and 2 present, 1 missing — should have None at index 1."""
        result = unflatten_attributes({
            "items.0.value": "first",
            "items.2.value": "third",
        })
        items = result["items"]
        assert len(items) == 3
        assert items[0] == {"value": "first"}
        assert items[1] is None
        assert items[2] == {"value": "third"}

    def test_top_level_key_no_dots(self):
        """A key with no dots should be a top-level key (not nested)."""
        result = unflatten_attributes({"metadata": '{"key": "value"}'})
        assert result == {"metadata": '{"key": "value"}'}

    def test_deep_nesting(self):
        result = unflatten_attributes({
            "a.b.c.d.e": "deep",
        })
        assert result == {"a": {"b": {"c": {"d": {"e": "deep"}}}}}

    def test_integer_values_preserved(self):
        result = unflatten_attributes({
            "llm.token_count.prompt": 100,
            "llm.token_count.completion": 50,
        })
        assert result["llm"]["token_count"]["prompt"] == 100
        assert result["llm"]["token_count"]["completion"] == 50

    def test_float_values_preserved(self):
        result = unflatten_attributes({
            "retrieval.documents.0.document.score": 0.95,
        })
        assert result["retrieval"]["documents"][0]["document"]["score"] == 0.95

    def test_list_values_preserved(self):
        result = unflatten_attributes({
            "tag.tags": ["prod", "v1"],
        })
        assert result["tag"]["tags"] == ["prod", "v1"]

    def test_bool_values_preserved(self):
        result = unflatten_attributes({
            "some.flag": True,
        })
        assert result["some"]["flag"] is True

    def test_vector_embedding(self):
        vec = [0.1, 0.2, 0.3, 0.4, 0.5]
        result = unflatten_attributes({
            "embedding.embeddings.0.embedding.vector": vec,
        })
        assert result["embedding"]["embeddings"][0]["embedding"]["vector"] == vec


# =====================================================================
# Tests for reconstruct_span_attributes (high-level)
# =====================================================================


class TestReconstructSpanAttributes:
    def test_empty(self):
        result = reconstruct_span_attributes(empty_attributes())
        assert result == {}

    def test_simple_chain_span(self):
        result = reconstruct_span_attributes(simple_chain_span())
        assert result["span_kind"] == "CHAIN"
        assert result["input"]["value"].startswith('{"messages"')
        assert result["input"]["mime_type"] == "application/json"
        assert result["output"]["value"] == "Hello! How can I help you today?"
        assert result["output"]["mime_type"] == "text/plain"

    def test_llm_span_single_message(self):
        result = reconstruct_span_attributes(llm_span_single_message())
        assert result["span_kind"] == "LLM"
        assert result["llm"]["model_name"] == "gpt-4-turbo"
        assert result["llm"]["system"] == "openai"
        assert result["llm"]["invocation_parameters"] == '{"temperature": 0.7, "max_tokens": 1024}'

        # Messages
        msgs_in = result["llm"]["input_messages"]
        assert len(msgs_in) == 1
        assert msgs_in[0]["role"] == "user"
        assert msgs_in[0]["content"] == "What is the weather?"

        msgs_out = result["llm"]["output_messages"]
        assert len(msgs_out) == 1
        assert msgs_out[0]["role"] == "assistant"

        # Token counts
        tc = result["llm"]["token_count"]
        assert tc["prompt"] == 12
        assert tc["completion"] == 15
        assert tc["total"] == 27

    def test_llm_span_multi_turn(self):
        result = reconstruct_span_attributes(llm_span_multi_turn())
        msgs = result["llm"]["input_messages"]
        assert len(msgs) == 4
        assert msgs[0]["role"] == "system"
        assert msgs[1]["role"] == "user"
        assert msgs[2]["role"] == "assistant"
        assert msgs[3]["role"] == "user"
        assert msgs[3]["content"] == "And 3+3?"

    def test_llm_span_with_tool_calls(self):
        result = reconstruct_span_attributes(llm_span_with_tool_calls())

        out_msgs = result["llm"]["output_messages"]
        assert len(out_msgs) == 1
        msg = out_msgs[0]
        assert msg["role"] == "assistant"
        assert msg["content"] == ""

        # Tool calls
        tool_calls = msg["tool_calls"]
        assert len(tool_calls) == 2

        assert tool_calls[0]["function"]["name"] == "get_weather"
        assert tool_calls[0]["function"]["arguments"] == '{"city": "NYC"}'
        assert tool_calls[0]["id"] == "call_abc123"

        assert tool_calls[1]["function"]["name"] == "get_weather"
        assert tool_calls[1]["function"]["arguments"] == '{"city": "SF"}'
        assert tool_calls[1]["id"] == "call_def456"

    def test_tool_span(self):
        result = reconstruct_span_attributes(tool_span())
        assert result["span_kind"] == "TOOL"
        assert result["tool"]["name"] == "get_weather"
        assert result["tool"]["description"] == "Get the current weather for a city"
        assert result["input"]["value"] == '{"city": "NYC"}'

    def test_retriever_span(self):
        result = reconstruct_span_attributes(retriever_span())
        assert result["span_kind"] == "RETRIEVER"

        docs = result["retrieval"]["documents"]
        assert len(docs) == 2

        assert docs[0]["content"] == "Machine learning is a subset of AI..."
        assert docs[0]["score"] == 0.95
        assert docs[0]["id"] == "doc-1"
        assert docs[0]["metadata"] == '{"source": "wikipedia", "page": 42}'

        assert docs[1]["content"] == "ML algorithms learn from data..."
        assert docs[1]["score"] == 0.87

    def test_embedding_span(self):
        result = reconstruct_span_attributes(embedding_span())
        assert result["span_kind"] == "EMBEDDING"
        assert result["embedding"]["model_name"] == "text-embedding-ada-002"

        embeddings = result["embedding"]["embeddings"]
        assert len(embeddings) == 2
        assert embeddings[0]["text"] == "hello world"
        assert embeddings[0]["vector"] == [0.1, 0.2, 0.3, 0.4, 0.5]
        assert embeddings[1]["text"] == "goodbye world"

    def test_session_and_metadata(self):
        result = reconstruct_span_attributes(span_with_session_and_metadata())
        assert result["session_id"] == "session-abc-123"
        assert result["user_id"] == "user-456"
        assert result["tags"] == ["production", "v1.2.3", "experiment-A"]

        # Metadata should be parsed from JSON string
        assert result["metadata"] == {"env": "production", "version": "1.2.3"}

    def test_metadata_invalid_json_kept_as_string(self):
        attrs = {"metadata": "not-json"}
        result = reconstruct_span_attributes(attrs)
        assert result["metadata"] == "not-json"

    def test_token_details_and_cost(self):
        result = reconstruct_span_attributes(llm_span_with_token_details())

        tc = result["llm"]["token_count"]
        assert tc["prompt"] == 100
        assert tc["completion"] == 50
        assert tc["total"] == 150
        assert tc["prompt_details"]["cache_read"] == 80
        assert tc["completion_details"]["reasoning"] == 20

        cost = result["llm"]["cost"]
        assert cost["prompt"] == 0.015
        assert cost["completion"] == 0.075
        assert cost["total"] == 0.090

    def test_llm_provider(self):
        result = reconstruct_span_attributes(llm_span_with_token_details())
        assert result["llm"]["provider"] == "anthropic"

    def test_mixed_full_span(self):
        """Integration test: a span with many attribute types together."""
        result = reconstruct_span_attributes(mixed_full_span())

        # Span kind
        assert result["span_kind"] == "LLM"

        # LLM fields
        assert result["llm"]["model_name"] == "gpt-4"
        assert result["llm"]["system"] == "openai"

        # Messages
        in_msgs = result["llm"]["input_messages"]
        assert len(in_msgs) == 2
        assert in_msgs[0]["role"] == "system"
        assert in_msgs[1]["role"] == "user"

        out_msgs = result["llm"]["output_messages"]
        assert len(out_msgs) == 1
        assert out_msgs[0]["tool_calls"][0]["function"]["name"] == "search"

        # Token counts
        assert result["llm"]["token_count"]["total"] == 50

        # I/O
        assert result["input"]["value"] == "Search for cats"
        assert result["output"]["value"] == ""

        # Session/user/metadata/tags
        assert result["session_id"] == "sess-001"
        assert result["user_id"] == "user-42"
        assert result["metadata"] == {"request_id": "req-999"}
        assert result["tags"] == ["test", "search"]

    def test_no_llm_fields_when_absent(self):
        """A CHAIN span should NOT have an llm key."""
        result = reconstruct_span_attributes(simple_chain_span())
        assert "llm" not in result

    def test_no_retrieval_fields_when_absent(self):
        result = reconstruct_span_attributes(llm_span_single_message())
        assert "retrieval" not in result

    def test_no_tool_fields_when_absent(self):
        result = reconstruct_span_attributes(llm_span_single_message())
        assert "tool" not in result
