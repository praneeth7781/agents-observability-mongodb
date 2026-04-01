"""Generate sample trace data in MongoDB for UI development.

Creates realistic-looking traces without needing a real LLM API key.

Usage:
    python scripts/seed_data.py [--count 10]
"""

import os
import sys
import random
import uuid
import argparse
from datetime import datetime, timezone, timedelta

sys.path.insert(
    0, os.path.join(os.path.dirname(__file__), "..", "packages", "exporter", "src")
)

from pymongo import MongoClient

from llm_obs_exporter.config import ExporterConfig
from llm_obs_exporter.schema import ensure_indexes

PROJECTS = ["chatbot-prod", "rag-pipeline", "code-assistant"]
MODELS = ["gpt-4-turbo", "gpt-4o", "claude-3-opus", "claude-3-sonnet"]
TOOLS = [
    ("search", "Search the web for information"),
    ("calculator", "Perform mathematical calculations"),
    ("get_weather", "Get current weather for a city"),
]
SAMPLE_QUESTIONS = [
    "What is the weather in New York?",
    "Explain quantum computing in simple terms.",
    "Write a Python function to sort a list.",
    "What are the benefits of renewable energy?",
    "How does machine learning work?",
    "Summarize the latest news about AI.",
    "What is the capital of France?",
    "Help me debug this code snippet.",
]


def _random_hex(n_bytes: int) -> str:
    return uuid.uuid4().hex[: n_bytes * 2]


def _generate_trace(base_time: datetime, project_id: str) -> list[dict]:
    """Generate a complete trace with realistic span hierarchy."""
    trace_id = _random_hex(16)
    model = random.choice(MODELS)
    question = random.choice(SAMPLE_QUESTIONS)
    has_tool_use = random.random() > 0.5
    has_error = random.random() > 0.9

    spans = []
    offset_ms = 0

    # Root span (LangGraph CHAIN)
    root_span_id = _random_hex(8)
    root_start = base_time + timedelta(milliseconds=offset_ms)
    total_duration_ms = random.randint(1000, 15000)
    root_end = root_start + timedelta(milliseconds=total_duration_ms)

    root = {
        "project_id": project_id,
            "trace_id": trace_id,
        "span_id": root_span_id,
        "name": "LangGraph",
        "span_kind": "CHAIN",
        "start_time": root_start,
        "end_time": root_end,
        "latency_ms": total_duration_ms,
        "status_code": "ERROR" if has_error else "OK",
        "input": {"value": question, "mime_type": "text/plain"},
        "output": {"value": "Here is my response...", "mime_type": "text/plain"},
        "session_id": f"session-{random.randint(1, 20):03d}",
        "user_id": f"user-{random.randint(1, 10):03d}",
        "metadata": {"env": random.choice(["production", "staging"])},
        "tags": [random.choice(["v1", "v2"]), "demo"],
        "events": [],
        "resource": {"service.name": "demo-llm-service"},
        "is_root": True,
        "has_error": has_error,
        "created_at": root_end,
    }
    spans.append(root)
    offset_ms += 50

    # Agent node -> LLM call
    agent_span_id = _random_hex(8)
    agent_start = base_time + timedelta(milliseconds=offset_ms)
    llm_duration = random.randint(500, 5000)
    agent_end = agent_start + timedelta(milliseconds=llm_duration + 100)

    spans.append({
        "project_id": project_id,
            "trace_id": trace_id,
        "span_id": agent_span_id,
        "parent_span_id": root_span_id,
        "name": "agent",
        "span_kind": "CHAIN",
        "start_time": agent_start,
        "end_time": agent_end,
        "latency_ms": llm_duration + 100,
        "status_code": "OK",
        "input": {"value": question},
        "events": [],
        "resource": {"service.name": "demo-llm-service"},
        "is_root": False,
        "has_error": False,
        "created_at": agent_end,
    })
    offset_ms += 20

    # LLM span
    llm_span_id = _random_hex(8)
    llm_start = base_time + timedelta(milliseconds=offset_ms)
    llm_end = llm_start + timedelta(milliseconds=llm_duration)
    prompt_tokens = random.randint(50, 500)
    completion_tokens = random.randint(20, 300)

    output_messages = [{"role": "assistant", "content": "Here is my response to your question."}]
    if has_tool_use:
        tool_name, _ = random.choice(TOOLS)
        output_messages = [{
            "role": "assistant",
            "content": "",
            "tool_calls": [{
                "id": f"call_{_random_hex(6)}",
                "function": {
                    "name": tool_name,
                    "arguments": '{"query": "' + question[:30] + '"}',
                },
            }],
        }]

    llm_span = {
        "project_id": project_id,
            "trace_id": trace_id,
        "span_id": llm_span_id,
        "parent_span_id": agent_span_id,
        "name": f"Chat{model.split('-')[0].title()}",
        "span_kind": "LLM",
        "start_time": llm_start,
        "end_time": llm_end,
        "latency_ms": llm_duration,
        "status_code": "ERROR" if has_error else "OK",
        "llm": {
            "model_name": model,
            "system": "openai" if "gpt" in model else "anthropic",
            "invocation_parameters": '{"temperature": 0.7}',
            "input_messages": [
                {"role": "system", "content": "You are a helpful assistant."},
                {"role": "user", "content": question},
            ],
            "output_messages": output_messages,
            "token_count": {
                "prompt": prompt_tokens,
                "completion": completion_tokens,
                "total": prompt_tokens + completion_tokens,
            },
        },
        "events": [],
        "resource": {"service.name": "demo-llm-service"},
        "is_root": False,
        "has_error": has_error,
        "created_at": llm_end,
    }

    if has_error:
        llm_span["status_message"] = "Rate limit exceeded"
        llm_span["events"].append({
            "name": "exception",
            "timestamp": llm_end,
            "attributes": {
                "exception.type": "openai.RateLimitError",
                "exception.message": "Rate limit exceeded",
                "exception.stacktrace": "Traceback (most recent call last):\n  ...",
            },
        })

    spans.append(llm_span)
    offset_ms += llm_duration + 50

    # Tool span (if tool use)
    if has_tool_use and not has_error:
        tool_name, tool_desc = random.choice(TOOLS)
        tool_duration = random.randint(100, 2000)
        tool_start = base_time + timedelta(milliseconds=offset_ms)
        tool_end = tool_start + timedelta(milliseconds=tool_duration)

        spans.append({
            "project_id": project_id,
            "trace_id": trace_id,
            "span_id": _random_hex(8),
            "parent_span_id": root_span_id,
            "name": tool_name,
            "span_kind": "TOOL",
            "start_time": tool_start,
            "end_time": tool_end,
            "latency_ms": tool_duration,
            "status_code": "OK",
            "tool": {"name": tool_name, "description": tool_desc},
            "input": {"value": '{"query": "test"}', "mime_type": "application/json"},
            "output": {"value": '{"result": "42"}', "mime_type": "application/json"},
            "events": [],
            "resource": {"service.name": "demo-llm-service"},
            "is_root": False,
            "has_error": False,
            "created_at": tool_end,
        })
        offset_ms += tool_duration + 50

        # Second LLM call after tool
        llm2_duration = random.randint(500, 3000)
        llm2_start = base_time + timedelta(milliseconds=offset_ms)
        llm2_end = llm2_start + timedelta(milliseconds=llm2_duration)
        prompt2 = random.randint(100, 600)
        comp2 = random.randint(50, 400)

        spans.append({
            "project_id": project_id,
            "trace_id": trace_id,
            "span_id": _random_hex(8),
            "parent_span_id": root_span_id,
            "name": f"Chat{model.split('-')[0].title()}",
            "span_kind": "LLM",
            "start_time": llm2_start,
            "end_time": llm2_end,
            "latency_ms": llm2_duration,
            "status_code": "OK",
            "llm": {
                "model_name": model,
                "system": "openai" if "gpt" in model else "anthropic",
                "input_messages": [
                    {"role": "system", "content": "You are a helpful assistant."},
                    {"role": "user", "content": question},
                    {"role": "assistant", "content": "", "tool_calls": [{
                        "id": f"call_{_random_hex(6)}",
                        "function": {"name": tool_name, "arguments": '{"query": "test"}'},
                    }]},
                    {"role": "tool", "content": '{"result": "42"}', "name": tool_name},
                ],
                "output_messages": [
                    {"role": "assistant", "content": "Based on my research, here is the answer to your question."},
                ],
                "token_count": {
                    "prompt": prompt2,
                    "completion": comp2,
                    "total": prompt2 + comp2,
                },
            },
            "events": [],
            "resource": {"service.name": "demo-llm-service"},
            "is_root": False,
            "has_error": False,
            "created_at": llm2_end,
        })

    return spans


def main():
    parser = argparse.ArgumentParser(description="Seed sample trace data")
    parser.add_argument("--count", type=int, default=10, help="Number of traces to generate")
    args = parser.parse_args()

    config = ExporterConfig()
    client = MongoClient(config.connection_string)
    collection = client[config.database][config.collection]

    ensure_indexes(collection)

    all_spans = []
    now = datetime.now(tz=timezone.utc)

    for i in range(args.count):
        base_time = now - timedelta(minutes=args.count - i, seconds=random.randint(0, 30))
        project = random.choice(PROJECTS)
        spans = _generate_trace(base_time, project)
        all_spans.extend(spans)

    collection.insert_many(all_spans, ordered=False)
    print(f"Inserted {len(all_spans)} spans across {args.count} traces into {config.database}.{config.collection}")

    client.close()


if __name__ == "__main__":
    main()
