"""
Reconstructs flattened OpenInference span attributes into nested structures.

OpenInference encodes complex LLM data (message arrays, tool calls, documents)
into flat OpenTelemetry attributes using an indexed prefix pattern:
    llm.input_messages.0.message.role = "system"
    llm.input_messages.0.message.content = "You are helpful."

This module converts those flat keys back into nested dicts/lists for MongoDB storage.
"""

from __future__ import annotations

import json
from typing import Any


def unflatten_attributes(attrs: dict[str, Any]) -> dict[str, Any]:
    """Convert flat OpenInference attributes into a nested dict structure.

    Handles the indexed prefix pattern where arrays of objects are encoded as:
        prefix.index.suffix = value

    Examples:
        {"llm.model_name": "gpt-4"} -> {"llm": {"model_name": "gpt-4"}}
        {"llm.input_messages.0.message.role": "user"} ->
            {"llm": {"input_messages": [{"message": {"role": "user"}}]}}
    """
    if not attrs:
        return {}

    result: dict[str, Any] = {}

    for key, value in attrs.items():
        parts = key.split(".")
        _set_nested(result, parts, value)

    return result


def _set_nested(root: dict | list, parts: list[str], value: Any) -> None:
    """Recursively navigate/create the nested structure and set the leaf value."""
    current: Any = root

    for i, part in enumerate(parts):
        is_last = i == len(parts) - 1

        if is_last:
            # Set the leaf value
            if isinstance(current, list):
                idx = int(part)
                _ensure_list_size(current, idx + 1)
                current[idx] = value
            else:
                current[part] = value
        else:
            next_part = parts[i + 1]
            next_is_index = next_part.isdigit()

            if isinstance(current, list):
                idx = int(part)
                _ensure_list_size(current, idx + 1)
                if current[idx] is None:
                    # Look ahead: if the part after next is a digit, next level is a list
                    current[idx] = [] if next_is_index else {}
                current = current[idx]
            else:
                if part not in current or current[part] is None:
                    current[part] = [] if next_is_index else {}
                current = current[part]


def _ensure_list_size(lst: list, size: int) -> None:
    """Extend a list with None values to reach the desired size."""
    while len(lst) < size:
        lst.append(None)


# ---- Top-level field names that OpenInference uses ----
_PROMOTED_SIMPLE_FIELDS = {
    "input": {"value", "mime_type"},
    "output": {"value", "mime_type"},
    "tool": {"name", "description", "parameters"},
    "embedding": {"model_name"},
}

_PROMOTED_SCALAR_KEYS = {
    "openinference.span.kind": "span_kind",
    "session.id": "session_id",
    "user.id": "user_id",
    "metadata": "metadata",
    "tag.tags": "tags",
}


def reconstruct_span_attributes(attrs: dict[str, Any]) -> dict[str, Any]:
    """Convert flat OpenInference attributes into the target MongoDB document structure.

    This is the main entry point for the exporter. It:
    1. Unflattens all attributes into a nested structure
    2. Promotes key fields to document top-level for indexing
    3. Parses JSON strings where appropriate (metadata, invocation_parameters)

    Returns a dict matching the target MongoDB document schema.
    """
    if not attrs:
        return {}

    nested = unflatten_attributes(attrs)
    doc: dict[str, Any] = {}

    # Promote simple nested fields: input.value, output.value, tool.name, etc.
    for group, fields in _PROMOTED_SIMPLE_FIELDS.items():
        if group in nested:
            group_data = nested[group]
            if isinstance(group_data, dict):
                promoted = {k: v for k, v in group_data.items() if k in fields}
                if promoted:
                    doc[group] = promoted

    # Promote scalar keys
    for flat_key, doc_key in _PROMOTED_SCALAR_KEYS.items():
        if flat_key in attrs:
            val = attrs[flat_key]
            # Parse metadata JSON string
            if doc_key == "metadata" and isinstance(val, str):
                try:
                    val = json.loads(val)
                except (json.JSONDecodeError, TypeError):
                    pass
            doc[doc_key] = val

    # Handle LLM-specific fields
    if "llm" in nested:
        llm_data = nested["llm"]
        if isinstance(llm_data, dict):
            llm_doc: dict[str, Any] = {}

            # Simple scalar fields
            for key in ("model_name", "system", "provider"):
                if key in llm_data:
                    llm_doc[key] = llm_data[key]

            # Invocation parameters (JSON string)
            if "invocation_parameters" in llm_data:
                llm_doc["invocation_parameters"] = llm_data["invocation_parameters"]

            # Token counts
            if "token_count" in llm_data:
                tc = llm_data["token_count"]
                if isinstance(tc, dict):
                    llm_doc["token_count"] = tc

            # Input messages: reconstruct from indexed pattern
            if "input_messages" in llm_data:
                llm_doc["input_messages"] = _reconstruct_messages(
                    llm_data["input_messages"]
                )

            # Output messages
            if "output_messages" in llm_data:
                llm_doc["output_messages"] = _reconstruct_messages(
                    llm_data["output_messages"]
                )

            # Tools (function definitions)
            if "tools" in llm_data:
                llm_doc["tools"] = _reconstruct_tools(llm_data["tools"])

            # Cost fields
            if "cost" in llm_data:
                llm_doc["cost"] = llm_data["cost"]

            if llm_doc:
                doc["llm"] = llm_doc

    # Handle retrieval documents
    if "retrieval" in nested:
        ret_data = nested["retrieval"]
        if isinstance(ret_data, dict) and "documents" in ret_data:
            doc["retrieval"] = {
                "documents": _reconstruct_documents(ret_data["documents"])
            }

    # Handle embedding fields
    if "embedding" in nested:
        emb_data = nested["embedding"]
        if isinstance(emb_data, dict):
            emb_doc: dict[str, Any] = {}
            if "model_name" in emb_data:
                emb_doc["model_name"] = emb_data["model_name"]
            if "embeddings" in emb_data:
                emb_doc["embeddings"] = _reconstruct_embeddings(
                    emb_data["embeddings"]
                )
            if emb_doc:
                doc["embedding"] = emb_doc

    return doc


def _reconstruct_messages(messages_data: Any) -> list[dict[str, Any]]:
    """Reconstruct message array from the unflattened structure.

    Input structure (after unflatten):
        [{"message": {"role": "user", "content": "hi", "tool_calls": [...]}}]

    Output structure (for MongoDB):
        [{"role": "user", "content": "hi", "tool_calls": [...]}]
    """
    if not isinstance(messages_data, list):
        return []

    messages = []
    for item in messages_data:
        if item is None:
            continue
        if isinstance(item, dict) and "message" in item:
            msg = item["message"]
            if isinstance(msg, dict):
                flat_msg: dict[str, Any] = {}
                for key in ("role", "content", "name"):
                    if key in msg:
                        flat_msg[key] = msg[key]

                # Tool calls within messages
                if "tool_calls" in msg:
                    flat_msg["tool_calls"] = _reconstruct_tool_calls(
                        msg["tool_calls"]
                    )

                messages.append(flat_msg)
        elif isinstance(item, dict):
            messages.append(item)

    return messages


def _reconstruct_tool_calls(tool_calls_data: Any) -> list[dict[str, Any]]:
    """Reconstruct tool call array from unflattened structure.

    Input (after unflatten):
        [{"tool_call": {"function": {"name": "get_weather", "arguments": "{...}"}, "id": "call_123"}}]

    Output:
        [{"id": "call_123", "function": {"name": "get_weather", "arguments": "{...}"}}]
    """
    if not isinstance(tool_calls_data, list):
        return []

    calls = []
    for item in tool_calls_data:
        if item is None:
            continue
        if isinstance(item, dict) and "tool_call" in item:
            tc = item["tool_call"]
            if isinstance(tc, dict):
                flat_tc: dict[str, Any] = {}
                if "id" in tc:
                    flat_tc["id"] = tc["id"]
                if "function" in tc and isinstance(tc["function"], dict):
                    flat_tc["function"] = tc["function"]
                calls.append(flat_tc)
        elif isinstance(item, dict):
            calls.append(item)

    return calls


def _reconstruct_documents(docs_data: Any) -> list[dict[str, Any]]:
    """Reconstruct retrieval document array.

    Input (after unflatten):
        [{"document": {"content": "...", "score": 0.95, "id": "doc-1", "metadata": "{...}"}}]

    Output:
        [{"content": "...", "score": 0.95, "id": "doc-1", "metadata": "{...}"}]
    """
    if not isinstance(docs_data, list):
        return []

    documents = []
    for item in docs_data:
        if item is None:
            continue
        if isinstance(item, dict) and "document" in item:
            doc = item["document"]
            if isinstance(doc, dict):
                documents.append(dict(doc))
        elif isinstance(item, dict):
            documents.append(item)

    return documents


def _reconstruct_tools(tools_data: Any) -> list[dict[str, Any]]:
    """Reconstruct LLM tools (function definitions) array.

    Input (after unflatten):
        [{"tool": {"json_schema": "{...}"}}]

    Output:
        [{"json_schema": "{...}"}]
    """
    if not isinstance(tools_data, list):
        return []

    tools = []
    for item in tools_data:
        if item is None:
            continue
        if isinstance(item, dict) and "tool" in item:
            tool = item["tool"]
            if isinstance(tool, dict):
                tools.append(dict(tool))
        elif isinstance(item, dict):
            tools.append(item)

    return tools


def _reconstruct_embeddings(embeddings_data: Any) -> list[dict[str, Any]]:
    """Reconstruct embedding array.

    Input (after unflatten):
        [{"embedding": {"text": "hello", "vector": [0.1, 0.2, ...]}}]

    Output:
        [{"text": "hello", "vector": [0.1, 0.2, ...]}]
    """
    if not isinstance(embeddings_data, list):
        return []

    embeddings = []
    for item in embeddings_data:
        if item is None:
            continue
        if isinstance(item, dict) and "embedding" in item:
            emb = item["embedding"]
            if isinstance(emb, dict):
                embeddings.append(dict(emb))
        elif isinstance(item, dict):
            embeddings.append(item)

    return embeddings
