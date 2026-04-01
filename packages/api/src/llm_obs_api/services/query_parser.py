"""Parse structured query expressions into MongoDB filters.

Supported syntax:
    field == "value"          Exact string match
    field != "value"          Not equal
    field > 100               Greater than (numeric)
    field < 100               Less than
    field >= 100              Greater than or equal
    field <= 100              Less than or equal
    field contains "text"     Case-insensitive substring match

Multiple expressions can be combined with 'and':
    metadata.env == "production" and latency_ms > 1000

Plain text (no operator) falls back to a full-text regex search.

Examples:
    metadata.execution_id == "1234567"
    llm.model_name == "gpt-4"
    latency_ms > 5000
    session_id contains "abc"
    name == "LangGraph" and has_error == true
"""

from __future__ import annotations

import re
from typing import Any

# Operators in order of longest match first
_OPERATORS = [">=", "<=", "!=", "==", ">", "<", "contains"]
_OP_PATTERN = re.compile(
    r"""
    \s*
    ([\w.]+)                     # field name (dotted path allowed)
    \s+
    (>=|<=|!=|==|>|<|contains)   # operator
    \s+
    ("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[\w.+-]+)  # value: quoted string or bare word
    \s*
    """,
    re.VERBOSE,
)


def parse_search_query(search: str) -> dict[str, Any] | None:
    """Parse a search string into a MongoDB query filter.

    Returns a MongoDB query dict, or None if the input is plain text
    (no recognized operators).
    """
    search = search.strip()
    if not search:
        return None

    # Check if this looks like a structured query (contains an operator)
    has_operator = any(f" {op} " in search for op in _OPERATORS)
    if not has_operator:
        return None

    # Split by ' and ' to support multiple conditions
    parts = re.split(r"\s+and\s+", search, flags=re.IGNORECASE)

    conditions: list[dict[str, Any]] = []
    for part in parts:
        condition = _parse_single_expression(part.strip())
        if condition:
            conditions.append(condition)

    if not conditions:
        return None

    if len(conditions) == 1:
        return conditions[0]

    return {"$and": conditions}


def _parse_single_expression(expr: str) -> dict[str, Any] | None:
    """Parse a single 'field op value' expression."""
    match = _OP_PATTERN.fullmatch(expr)
    if not match:
        return None

    field = match.group(1)
    operator = match.group(2)
    raw_value = match.group(3)

    # Unquote string values
    value = _parse_value(raw_value)

    # For == and !=, try matching both string and numeric forms
    # e.g. "1234567" should match whether stored as str or int in MongoDB
    alternatives = _get_type_alternatives(value)

    # Build MongoDB condition
    if operator == "==":
        if alternatives:
            return {"$or": [{field: v} for v in alternatives]}
        return {field: value}
    elif operator == "!=":
        if alternatives:
            return {field: {"$nin": alternatives}}
        return {field: {"$ne": value}}
    elif operator == ">":
        return {field: {"$gt": value}}
    elif operator == "<":
        return {field: {"$lt": value}}
    elif operator == ">=":
        return {field: {"$gte": value}}
    elif operator == "<=":
        return {field: {"$lte": value}}
    elif operator == "contains":
        if isinstance(value, str):
            return {field: {"$regex": re.escape(value), "$options": "i"}}
        return {field: value}

    return None


def _get_type_alternatives(value: Any) -> list[Any] | None:
    """For values that could be ambiguous (string vs number), return all possible types.

    e.g. the string "1234567" should also try matching integer 1234567,
    and the integer 1234567 should also try matching string "1234567".
    """
    if isinstance(value, str):
        # String that looks numeric — also try as int/float
        try:
            int_val = int(value)
            return [value, int_val]
        except ValueError:
            pass
        try:
            float_val = float(value)
            return [value, float_val]
        except ValueError:
            pass
    elif isinstance(value, int):
        # Integer — also try as string
        return [value, str(value)]
    elif isinstance(value, float):
        return [value, str(value)]

    return None


def _parse_value(raw: str) -> Any:
    """Parse a raw value string into the appropriate Python type."""
    # Quoted string
    if (raw.startswith('"') and raw.endswith('"')) or (raw.startswith("'") and raw.endswith("'")):
        return raw[1:-1].replace('\\"', '"').replace("\\'", "'")

    # Boolean
    if raw.lower() == "true":
        return True
    if raw.lower() == "false":
        return False

    # None/null
    if raw.lower() in ("null", "none"):
        return None

    # Integer
    try:
        return int(raw)
    except ValueError:
        pass

    # Float
    try:
        return float(raw)
    except ValueError:
        pass

    # Bare string
    return raw
