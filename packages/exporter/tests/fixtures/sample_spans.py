"""
Sample flattened attribute dicts mimicking real OpenInference span output.

These fixtures represent the flat attributes as they arrive on a ReadableSpan
from the LangChainInstrumentor, before any reconstruction.
"""


def empty_attributes() -> dict:
    return {}


def simple_chain_span() -> dict:
    """A basic CHAIN span with input/output values."""
    return {
        "openinference.span.kind": "CHAIN",
        "input.value": '{"messages": [{"role": "user", "content": "Hello"}]}',
        "input.mime_type": "application/json",
        "output.value": "Hello! How can I help you today?",
        "output.mime_type": "text/plain",
    }


def llm_span_single_message() -> dict:
    """An LLM span with one input message and one output message."""
    return {
        "openinference.span.kind": "LLM",
        "llm.model_name": "gpt-4-turbo",
        "llm.system": "openai",
        "llm.invocation_parameters": '{"temperature": 0.7, "max_tokens": 1024}',
        "llm.input_messages.0.message.role": "user",
        "llm.input_messages.0.message.content": "What is the weather?",
        "llm.output_messages.0.message.role": "assistant",
        "llm.output_messages.0.message.content": "I'd be happy to help with the weather!",
        "llm.token_count.prompt": 12,
        "llm.token_count.completion": 15,
        "llm.token_count.total": 27,
        "input.value": "What is the weather?",
        "output.value": "I'd be happy to help with the weather!",
    }


def llm_span_multi_turn() -> dict:
    """An LLM span with system message, user message, and assistant response."""
    return {
        "openinference.span.kind": "LLM",
        "llm.model_name": "gpt-4-turbo",
        "llm.input_messages.0.message.role": "system",
        "llm.input_messages.0.message.content": "You are a helpful assistant.",
        "llm.input_messages.1.message.role": "user",
        "llm.input_messages.1.message.content": "What is 2+2?",
        "llm.input_messages.2.message.role": "assistant",
        "llm.input_messages.2.message.content": "2+2 equals 4.",
        "llm.input_messages.3.message.role": "user",
        "llm.input_messages.3.message.content": "And 3+3?",
        "llm.output_messages.0.message.role": "assistant",
        "llm.output_messages.0.message.content": "3+3 equals 6.",
        "llm.token_count.prompt": 45,
        "llm.token_count.completion": 8,
        "llm.token_count.total": 53,
    }


def llm_span_with_tool_calls() -> dict:
    """An LLM span where the model makes tool calls."""
    return {
        "openinference.span.kind": "LLM",
        "llm.model_name": "gpt-4-turbo",
        "llm.input_messages.0.message.role": "system",
        "llm.input_messages.0.message.content": "You are a helpful assistant.",
        "llm.input_messages.1.message.role": "user",
        "llm.input_messages.1.message.content": "What is the weather in NYC and SF?",
        "llm.output_messages.0.message.role": "assistant",
        "llm.output_messages.0.message.content": "",
        "llm.output_messages.0.message.tool_calls.0.tool_call.function.name": "get_weather",
        "llm.output_messages.0.message.tool_calls.0.tool_call.function.arguments": '{"city": "NYC"}',
        "llm.output_messages.0.message.tool_calls.0.tool_call.id": "call_abc123",
        "llm.output_messages.0.message.tool_calls.1.tool_call.function.name": "get_weather",
        "llm.output_messages.0.message.tool_calls.1.tool_call.function.arguments": '{"city": "SF"}',
        "llm.output_messages.0.message.tool_calls.1.tool_call.id": "call_def456",
        "llm.token_count.prompt": 50,
        "llm.token_count.completion": 35,
        "llm.token_count.total": 85,
    }


def tool_span() -> dict:
    """A TOOL span for a function call."""
    return {
        "openinference.span.kind": "TOOL",
        "tool.name": "get_weather",
        "tool.description": "Get the current weather for a city",
        "tool.parameters": '{"type": "object", "properties": {"city": {"type": "string"}}}',
        "input.value": '{"city": "NYC"}',
        "input.mime_type": "application/json",
        "output.value": '{"temperature": 72, "condition": "sunny"}',
        "output.mime_type": "application/json",
    }


def retriever_span() -> dict:
    """A RETRIEVER span with documents and scores."""
    return {
        "openinference.span.kind": "RETRIEVER",
        "input.value": "What is machine learning?",
        "retrieval.documents.0.document.content": "Machine learning is a subset of AI...",
        "retrieval.documents.0.document.score": 0.95,
        "retrieval.documents.0.document.id": "doc-1",
        "retrieval.documents.0.document.metadata": '{"source": "wikipedia", "page": 42}',
        "retrieval.documents.1.document.content": "ML algorithms learn from data...",
        "retrieval.documents.1.document.score": 0.87,
        "retrieval.documents.1.document.id": "doc-2",
        "retrieval.documents.1.document.metadata": '{"source": "textbook", "chapter": 3}',
    }


def embedding_span() -> dict:
    """An EMBEDDING span with text and vectors."""
    return {
        "openinference.span.kind": "EMBEDDING",
        "embedding.model_name": "text-embedding-ada-002",
        "embedding.embeddings.0.embedding.text": "hello world",
        "embedding.embeddings.0.embedding.vector": [0.1, 0.2, 0.3, 0.4, 0.5],
        "embedding.embeddings.1.embedding.text": "goodbye world",
        "embedding.embeddings.1.embedding.vector": [0.6, 0.7, 0.8, 0.9, 1.0],
    }


def span_with_session_and_metadata() -> dict:
    """A span with session ID, user ID, tags, and metadata."""
    return {
        "openinference.span.kind": "CHAIN",
        "session.id": "session-abc-123",
        "user.id": "user-456",
        "metadata": '{"env": "production", "version": "1.2.3"}',
        "tag.tags": ["production", "v1.2.3", "experiment-A"],
        "input.value": "Hello",
        "output.value": "Hi there!",
    }


def llm_span_with_token_details() -> dict:
    """An LLM span with detailed token counts including cache and cost."""
    return {
        "openinference.span.kind": "LLM",
        "llm.model_name": "claude-3-opus",
        "llm.provider": "anthropic",
        "llm.token_count.prompt": 100,
        "llm.token_count.completion": 50,
        "llm.token_count.total": 150,
        "llm.token_count.prompt_details.cache_read": 80,
        "llm.token_count.completion_details.reasoning": 20,
        "llm.cost.prompt": 0.015,
        "llm.cost.completion": 0.075,
        "llm.cost.total": 0.090,
        "llm.input_messages.0.message.role": "user",
        "llm.input_messages.0.message.content": "Explain quantum computing",
        "llm.output_messages.0.message.role": "assistant",
        "llm.output_messages.0.message.content": "Quantum computing uses quantum bits...",
    }


def mixed_full_span() -> dict:
    """A complex span with many attribute types mixed together."""
    return {
        "openinference.span.kind": "LLM",
        "llm.model_name": "gpt-4",
        "llm.system": "openai",
        "llm.invocation_parameters": '{"temperature": 0}',
        "llm.input_messages.0.message.role": "system",
        "llm.input_messages.0.message.content": "You are an assistant.",
        "llm.input_messages.1.message.role": "user",
        "llm.input_messages.1.message.content": "Search for cats",
        "llm.output_messages.0.message.role": "assistant",
        "llm.output_messages.0.message.content": "",
        "llm.output_messages.0.message.tool_calls.0.tool_call.function.name": "search",
        "llm.output_messages.0.message.tool_calls.0.tool_call.function.arguments": '{"query": "cats"}',
        "llm.output_messages.0.message.tool_calls.0.tool_call.id": "call_1",
        "llm.token_count.prompt": 30,
        "llm.token_count.completion": 20,
        "llm.token_count.total": 50,
        "input.value": "Search for cats",
        "input.mime_type": "text/plain",
        "output.value": "",
        "output.mime_type": "text/plain",
        "session.id": "sess-001",
        "user.id": "user-42",
        "metadata": '{"request_id": "req-999"}',
        "tag.tags": ["test", "search"],
    }
