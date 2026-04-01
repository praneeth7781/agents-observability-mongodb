# Building a custom LLM observability system to replace Arize Phoenix

**You can fully replace Phoenix with three components: the existing OpenInference `LangChainInstrumentor` for span generation, a custom `SpanExporter` writing to MongoDB, and a React-based trace UI.** The architecture is straightforward because OpenInference generates standard OpenTelemetry spans — you only need to swap the export backend and build a visualization layer. This report covers every implementation-level detail: exact attribute strings, class signatures, schema designs, and production configurations.

The key technical insight is that OpenInference encodes complex LLM data (message arrays, tool calls, documents) into flat OpenTelemetry attributes using an **indexed prefix pattern** — `llm.input_messages.0.message.role`, `llm.input_messages.0.message.content`, etc. Your MongoDB exporter must reconstruct these flat attributes into nested documents for efficient querying and display.

---

## OpenInference semantic conventions define the data contract

Every span emitted by the `LangChainInstrumentor` carries attributes following the OpenInference spec. The **required** attribute on every span is `openinference.span.kind`, which takes one of these string values:

`"LLM"` | `"CHAIN"` | `"TOOL"` | `"RETRIEVER"` | `"EMBEDDING"` | `"AGENT"` | `"RERANKER"` | `"GUARDRAIL"` | `"EVALUATOR"` | `"PROMPT"`

These are uppercase strings in Python (the `OpenInferenceSpanKindValues` enum from `openinference.semconv.trace`). All constants live in a single importable module:

```python
from openinference.semconv.trace import (
    SpanAttributes,              # input.value, output.value, llm.*, etc.
    MessageAttributes,           # message.role, message.content, etc.
    DocumentAttributes,          # document.id, document.score, etc.
    EmbeddingAttributes,         # embedding.text, embedding.vector
    ToolCallAttributes,          # tool_call.function.name, tool_call.function.arguments
    RerankerAttributes,          # reranker.query, reranker.model_name, etc.
    OpenInferenceSpanKindValues, # LLM, CHAIN, TOOL, RETRIEVER, etc.
    OpenInferenceMimeTypeValues, # TEXT="text/plain", JSON="application/json"
)
```

**Core span attributes** (`SpanAttributes` constants → exact string values):

| Constant | String value | Type |
|---|---|---|
| `INPUT_VALUE` | `"input.value"` | str |
| `INPUT_MIME_TYPE` | `"input.mime_type"` | str |
| `OUTPUT_VALUE` | `"output.value"` | str |
| `OUTPUT_MIME_TYPE` | `"output.mime_type"` | str |
| `LLM_MODEL_NAME` | `"llm.model_name"` | str |
| `LLM_INVOCATION_PARAMETERS` | `"llm.invocation_parameters"` | JSON str |
| `LLM_INPUT_MESSAGES` | `"llm.input_messages"` | indexed prefix† |
| `LLM_OUTPUT_MESSAGES` | `"llm.output_messages"` | indexed prefix† |
| `LLM_TOKEN_COUNT_PROMPT` | `"llm.token_count.prompt"` | int |
| `LLM_TOKEN_COUNT_COMPLETION` | `"llm.token_count.completion"` | int |
| `LLM_TOKEN_COUNT_TOTAL` | `"llm.token_count.total"` | int |
| `LLM_SYSTEM` | `"llm.system"` | str (e.g. `"openai"`) |
| `LLM_PROVIDER` | `"llm.provider"` | str (e.g. `"azure"`) |
| `LLM_TOOLS` | `"llm.tools"` | indexed prefix† |
| `RETRIEVAL_DOCUMENTS` | `"retrieval.documents"` | indexed prefix† |
| `EMBEDDING_EMBEDDINGS` | `"embedding.embeddings"` | indexed prefix† |
| `EMBEDDING_MODEL_NAME` | `"embedding.model_name"` | str |
| `TOOL_NAME` | `"tool.name"` | str |
| `TOOL_DESCRIPTION` | `"tool.description"` | str |
| `TOOL_PARAMETERS` | `"tool.parameters"` | JSON str |
| `METADATA` | `"metadata"` | JSON str |
| `TAG_TAGS` | `"tag.tags"` | list of str |
| `SESSION_ID` | `"session.id"` | str |
| `USER_ID` | `"user.id"` | str |

Additional token detail attributes exist for cache and reasoning tokens: `"llm.token_count.prompt_details.cache_read"`, `"llm.token_count.completion_details.reasoning"`, and corresponding cost attributes like `"llm.cost.prompt"`, `"llm.cost.completion"`, `"llm.cost.total"`.

**The indexed prefix flattening pattern** is the most critical implementation detail. OTel attributes only support flat primitives (`str`, `int`, `float`, `bool`, and homogeneous sequences). OpenInference encodes arrays of objects using `prefix.index.suffix` notation:

```
llm.input_messages.0.message.role = "system"
llm.input_messages.0.message.content = "You are a helpful assistant."
llm.input_messages.1.message.role = "user"
llm.input_messages.1.message.content = "What is the weather?"
llm.output_messages.0.message.role = "assistant"
llm.output_messages.0.message.tool_calls.0.tool_call.function.name = "get_weather"
llm.output_messages.0.message.tool_calls.0.tool_call.function.arguments = "{\"city\": \"NYC\"}"
llm.output_messages.0.message.tool_calls.0.tool_call.id = "call_abc123"
retrieval.documents.0.document.content = "The quick brown fox..."
retrieval.documents.0.document.score = 0.95
retrieval.documents.0.document.metadata = "{\"source\": \"wikipedia\"}"
embedding.embeddings.0.embedding.text = "hello world"
embedding.embeddings.0.embedding.vector = [0.1, 0.2, 0.3, ...]
```

Your exporter **must parse these flattened keys back into nested structures** for MongoDB storage. Message roles follow these conventions: `"user"`, `"assistant"`, `"system"`, `"tool"`, and the legacy `"function"`.

---

## The SpanExporter interface requires three methods

The custom exporter implements `opentelemetry.sdk.trace.export.SpanExporter`. The interface is a duck-typed class (not ABC) with three methods:

```python
from opentelemetry.sdk.trace.export import SpanExporter, SpanExportResult
from opentelemetry.sdk.trace import ReadableSpan
import typing

class SpanExporter:
    def export(self, spans: typing.Sequence[ReadableSpan]) -> SpanExportResult: ...
    def shutdown(self) -> None: ...
    def force_flush(self, timeout_millis: int = 30000) -> bool: ...
```

`SpanExportResult` is an enum: **`SUCCESS = 0`** and **`FAILURE = 1`**. The `export` method must never raise exceptions — always catch and return `FAILURE`.

**ReadableSpan properties** you'll access in the exporter:

| Property | Type | Notes |
|---|---|---|
| `name` | `str` | Span operation name |
| `get_span_context()` | `SpanContext` | Contains `trace_id` (128-bit int) and `span_id` (64-bit int) |
| `parent` | `SpanContext | None` | Parent's SpanContext, `None` for root spans |
| `start_time` | `int` | **Nanoseconds** since Unix epoch |
| `end_time` | `int` | **Nanoseconds** since Unix epoch |
| `attributes` | `Mapping[str, AttributeValue]` | All span attributes |
| `status` | `Status` | `.status_code` → `StatusCode.UNSET/OK/ERROR`; `.description` |
| `events` | `tuple` | Exception events with `name`, `timestamp`, `attributes` |
| `resource` | `Resource` | Service-level attributes |
| `kind` | `SpanKind` | OTel kind (typically `INTERNAL` for OpenInference spans) |

**ID format conversion** is essential — `trace_id` and `span_id` are Python integers, not hex strings:

```python
ctx = span.get_span_context()
trace_id_hex = format(ctx.trace_id, "032x")  # → "b51058883c02f880111c959f3aa786a2"
span_id_hex = format(ctx.span_id, "016x")    # → "b2fa4c39f5f35e13"
parent_id = format(span.parent.span_id, "016x") if span.parent else None
```

**Time conversion**: `start_time` and `end_time` are nanoseconds. Convert to Python datetime with `datetime.utcfromtimestamp(span.start_time / 1e9)`. Compute duration with `(span.end_time - span.start_time) / 1e6` for milliseconds.

**Exception events** follow a standard structure: event name is `"exception"`, with attributes `"exception.type"`, `"exception.message"`, `"exception.stacktrace"`, and `"exception.escaped"`.

---

## TracerProvider and BatchSpanProcessor wire everything together

The complete initialization chain connects the instrumentor to your custom exporter:

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.sdk.resources import Resource
from openinference.instrumentation.langchain import LangChainInstrumentor

resource = Resource.create({"service.name": "my-llm-service"})
provider = TracerProvider(resource=resource)
exporter = MongoDBSpanExporter(connection_string="mongodb://localhost:27017")
processor = BatchSpanProcessor(exporter)
provider.add_span_processor(processor)
trace.set_tracer_provider(provider)

LangChainInstrumentor().instrument(tracer_provider=provider)
```

**BatchSpanProcessor defaults** (configurable via constructor or environment variables):

| Parameter | Default | Env variable |
|---|---|---|
| `max_queue_size` | **2048** | `OTEL_BSP_MAX_QUEUE_SIZE` |
| `schedule_delay_millis` | **5000** (5s) | `OTEL_BSP_SCHEDULE_DELAY` |
| `max_export_batch_size` | **512** | `OTEL_BSP_MAX_EXPORT_BATCH_SIZE` |
| `export_timeout_millis` | **30000** (30s) | `OTEL_BSP_EXPORT_TIMEOUT` |

The processor buffers spans in an in-memory deque. A background thread wakes every 5 seconds (or when the queue hits ~50% capacity) and calls `exporter.export()` with up to 512 spans. **If the queue fills to 2048, new spans are silently dropped** — LLM call latency is never affected because `on_end()` is an O(1) deque append.

---

## LangChainInstrumentor traces LangGraph via callbacks, with caveats

The instrumentor (`openinference-instrumentation-langchain`, v0.1.59+) does not monkey-patch LangChain. It registers a callback handler (`OpenInferenceTracer`) into LangChain's `CallbackManager`. Since LangGraph is built on `langchain-core`, instrumentation works automatically.

**Span hierarchy for a typical LangGraph ReAct agent:**

```
LangGraph (CHAIN, root)
├── __start__ (CHAIN)
├── agent (CHAIN)
│   └── ChatOpenAI (LLM)         ← llm.input_messages, llm.output_messages, token counts
├── tools (CHAIN)
│   └── search (TOOL)            ← tool.name, input.value, output.value
├── agent (CHAIN)                ← second loop iteration
│   └── ChatOpenAI (LLM)
└── __end__ (CHAIN)
```

The instrumentor maps LangChain `run_type` to OpenInference span kind: `"llm"`/`"chat_model"` → `LLM`, `"chain"` → `CHAIN`, `"tool"` → `TOOL`, `"retriever"` → `RETRIEVER`. **All LangGraph nodes are `CHAIN` spans** — the instrumentor does not auto-assign `AGENT` span kind. Conditional edges are invisible in traces; only the selected nodes appear.

**Graph cycles** (agent loops) produce new sibling spans at the same depth under the graph root. Three iterations of `agent → tools` yield six node spans with identical names but unique span IDs.

**Three known gotchas** are critical for production:

- **Async trace breakage** (Issue #2190): `ainvoke()` with LangGraph produces broken, ungrouped traces. Synchronous `invoke()` works correctly. This is a confirmed open bug as of September 2025.
- **JSON serialization of LangGraph state** (Issue #2827): When state contains `BaseMessage` objects, `input.value` and `output.value` get Python `repr()` strings instead of parseable JSON.
- **Streaming**: `astream` does not emit per-chunk spans; the instrumentor captures the complete operation.

**Configuration beyond basic setup** includes `TraceConfig` for privacy controls and the `using_attributes` context manager:

```python
from openinference.instrumentation import TraceConfig, using_attributes

config = TraceConfig(hide_inputs=False, hide_outputs=False, hide_input_messages=False)
LangChainInstrumentor().instrument(tracer_provider=provider, config=config)

with using_attributes(session_id="s-123", user_id="u-456", tags=["production"]):
    result = graph.invoke({"messages": [HumanMessage(content="Hello")]})
```

---

## MongoDB schema: one document per span with attribute reconstruction

**Store each span as an individual document** in a `spans` collection. Embedding spans inside trace documents risks the 16MB BSON limit — a single RAG trace with long context can exceed 100KB per LLM span, and agent loops multiply this rapidly.

The exporter should **reconstruct the flattened OpenInference attributes into nested MongoDB documents**. Here is the target document structure:

```javascript
{
  "trace_id": "6c80880dbeb609e2ed41e06a6397a0dd",
  "span_id": "d9bdedf0df0b7208",
  "parent_span_id": "7eb5df0046c77cd2",       // null for root spans
  "name": "ChatOpenAI",
  "span_kind": "LLM",
  "start_time": ISODate("2024-05-08T21:46:11.480Z"),
  "end_time": ISODate("2024-05-08T21:46:35.368Z"),
  "latency_ms": 23887,                         // precomputed
  "status_code": "OK",
  "status_message": null,
  "input": { "value": "...", "mime_type": "application/json" },
  "output": { "value": "...", "mime_type": "text/plain" },
  "llm": {
    "model_name": "gpt-4-turbo",
    "invocation_parameters": "{\"temperature\": 0.7}",
    "input_messages": [
      {"role": "system", "content": "You are helpful."},
      {"role": "user", "content": "What is the weather?"}
    ],
    "output_messages": [
      {"role": "assistant", "content": "", "tool_calls": [
        {"id": "call_abc", "function": {"name": "get_weather", "arguments": "{\"city\":\"NYC\"}"}}
      ]}
    ],
    "token_count": {"prompt": 45, "completion": 28, "total": 73}
  },
  "retrieval": {
    "documents": [
      {"id": "doc-1", "score": 0.95, "content": "...", "metadata": "{}"}
    ]
  },
  "tool": {"name": "search", "description": "...", "parameters": "{}"},
  "session_id": "s-123",
  "user_id": "u-456",
  "metadata": {"env": "production"},
  "tags": ["production"],
  "events": [{"name": "exception", "timestamp": ISODate("..."), "attributes": {...}}],
  "resource": {"service.name": "my-llm-service"},
  "is_root": false,
  "has_error": false,
  "created_at": ISODate("2024-05-08T21:46:35.368Z")
}
```

The core parsing logic in the exporter must iterate flattened attribute keys and reconstruct nested structures. A regex-based approach works well:

```python
import re

def unflatten_attributes(attrs: dict) -> dict:
    """Convert 'llm.input_messages.0.message.role' → nested dicts/lists."""
    result = {}
    for key, value in attrs.items():
        parts = key.split(".")
        current = result
        for i, part in enumerate(parts[:-1]):
            next_part = parts[i + 1]
            if next_part.isdigit():
                current = current.setdefault(part, [])
            elif isinstance(current, list):
                idx = int(part)
                while len(current) <= idx:
                    current.append({})
                current = current[idx]
            else:
                current = current.setdefault(part, {})
        # Set leaf value
        leaf = parts[-1]
        if isinstance(current, list):
            idx = int(leaf)
            while len(current) <= idx:
                current.append(None)
            current[idx] = value
        else:
            current[leaf] = value
    return result
```

**Essential indexes** (follow MongoDB's ESR rule — Equality, Sort, Range):

```python
spans.create_index([("trace_id", 1), ("start_time", 1)])          # Trace reconstruction
spans.create_index([("is_root", 1), ("start_time", -1)])           # Trace listing
spans.create_index([("span_kind", 1), ("start_time", -1)])         # Filter by kind
spans.create_index([("status_code", 1), ("start_time", -1)])       # Error queries
spans.create_index([("llm.model_name", 1), ("start_time", -1)])    # Model filtering
spans.create_index([("session_id", 1), ("start_time", 1)])         # Session view
spans.create_index([("created_at", 1)], expireAfterSeconds=2592000) # 30-day TTL
```

For trace-level listing, query root spans (`is_root: true`) sorted by `start_time` descending. Reconstruct the full trace by fetching all spans matching a `trace_id`. Consider a **materialized `traces` collection** with precomputed summaries (total latency, span count, total tokens, error flag) updated on each batch insert for fast list views.

---

## Production exporter with connection pooling and error handling

```python
from datetime import datetime, timezone
from pymongo import MongoClient
from pymongo.errors import PyMongoError
from opentelemetry.sdk.trace.export import SpanExporter, SpanExportResult
from opentelemetry.sdk.trace import ReadableSpan
import typing, logging

logger = logging.getLogger(__name__)

class MongoDBSpanExporter(SpanExporter):
    def __init__(self, connection_string: str, database: str = "llm_traces"):
        self._client = MongoClient(
            connection_string,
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
        self._collection = self._client[database]["spans"]
        self._stopped = False

    def export(self, spans: typing.Sequence[ReadableSpan]) -> SpanExportResult:
        if self._stopped:
            return SpanExportResult.FAILURE
        try:
            docs = [self._span_to_doc(s) for s in spans]
            if docs:
                self._collection.insert_many(docs, ordered=False)
            return SpanExportResult.SUCCESS
        except PyMongoError:
            logger.exception(f"Failed to export {len(spans)} spans")
            return SpanExportResult.FAILURE
        except Exception:
            logger.exception("Unexpected error in span export")
            return SpanExportResult.FAILURE

    def shutdown(self) -> None:
        self._stopped = True
        self._client.close()

    def force_flush(self, timeout_millis: int = 30000) -> bool:
        return True

    def _span_to_doc(self, span: ReadableSpan) -> dict:
        ctx = span.get_span_context()
        attrs = dict(span.attributes) if span.attributes else {}
        start_dt = datetime.fromtimestamp(span.start_time / 1e9, tz=timezone.utc)
        end_dt = datetime.fromtimestamp(span.end_time / 1e9, tz=timezone.utc)
        return {
            "trace_id": format(ctx.trace_id, "032x"),
            "span_id": format(ctx.span_id, "016x"),
            "parent_span_id": format(span.parent.span_id, "016x") if span.parent else None,
            "name": span.name,
            "span_kind": attrs.get("openinference.span.kind", "CHAIN"),
            "start_time": start_dt,
            "end_time": end_dt,
            "latency_ms": (span.end_time - span.start_time) / 1e6,
            "status_code": span.status.status_code.name,
            "status_message": span.status.description,
            "attributes": self._reconstruct_attributes(attrs),
            "events": [
                {"name": e.name, "timestamp": datetime.fromtimestamp(e.timestamp / 1e9, tz=timezone.utc),
                 "attributes": dict(e.attributes) if e.attributes else {}}
                for e in span.events
            ],
            "resource": dict(span.resource.attributes) if span.resource else {},
            "is_root": span.parent is None,
            "has_error": span.status.status_code.name == "ERROR",
            "created_at": end_dt,
        }
```

**Resilience when MongoDB is down**: The `BatchSpanProcessor` queue absorbs bursts. If exports fail, the processor logs warnings and continues. When the queue fills to `max_queue_size` (2048), new spans are silently dropped. The LLM call path is never blocked — all I/O happens on the background worker thread. The exporter must return `SpanExportResult.FAILURE` on error and **never raise exceptions**, since it runs on the processor's worker thread.

**Write concern `w:1`** (acknowledged by primary only, no journal sync) is appropriate for trace data — it's append-only, acceptable to lose rare spans during failover, and significantly faster than `w:"majority"`. Use `ordered=False` in `insert_many` so partial failures don't block the entire batch. Enable **`zstd` compression** at the WiredTiger storage engine level for 3–5× compression on text-heavy trace data.

**Data volume estimates** assuming an average of 5 spans per trace at ~30KB per trace:

| Throughput | Spans/day | Raw storage/day | 30-day total |
|---|---|---|---|
| 100 traces/day | 500 | 15 MB | ~450 MB |
| 1,000 traces/day | 5,000 | 150 MB | ~4.5 GB |
| 10,000 traces/day | 50,000 | 1.5 GB | ~45 GB |

With `zstd` block compression, actual disk usage drops to 20–33% of these estimates. A single MongoDB replica set handles 10,000 traces/day comfortably. For content exceeding **100KB per field**, truncate and store the full content in an overflow collection to stay safely under the 16MB BSON limit.

---

## The trace UI should combine Langfuse patterns with Jaeger's waterfall

For the visualization layer, two open-source projects provide the best reference code — both under permissive licenses:

**Langfuse** (MIT license) is the strongest reference for LLM-specific trace UI. Its `ObservationTree.tsx` implements recursive span tree rendering with expand/collapse and color coding by latency percentile. `TraceTimelineView.tsx` renders the waterfall with proportional bar widths. `IOPreview.tsx` handles the critical task of rendering LLM inputs/outputs, including automatic ChatML detection that parses OpenAI message arrays into a chat-bubble format. Study these files in the `web/src/components/trace/` directory.

**Jaeger UI** (Apache 2.0) provides the definitive waterfall timeline implementation. Its `TraceTimelineViewer` and `VirtualizedTraceView` components handle traces with hundreds of spans using windowed rendering. The codebase uses React 19, TypeScript, Vite, and Ant Design. The `@jaegertracing/plexus` package provides directed graph visualization.

The recommended tech stack for a custom build:

- **React 19 + TypeScript + Vite** for the application shell
- **`react-window`** or **`@tanstack/react-virtual`** for virtualized span lists (essential for 100+ span traces)
- **TanStack Query** for data fetching with polling-based refresh
- **d3-scale** for timeline calculations, CSS positioned divs for waterfall bars
- **Monaco Editor** (read-only) for prompt/completion display with syntax highlighting
- **REST API** for trace list/search endpoints, **GraphQL** for detailed span queries

The tree-building algorithm is straightforward — two-pass: first create a map of `spanId → node`, then iterate to attach children to parents via `parentSpanId`. Sort children by `start_time`. Flatten the tree to rows for virtualized rendering, expanding/collapsing subtrees based on user interaction.

Key LLM-specific UI features to implement beyond generic tracing:

- **Chat message rendering**: Parse the reconstructed `llm.input_messages` / `llm.output_messages` arrays into role-tagged message bubbles (system=gray, user=blue, assistant=green, tool=orange)
- **Token count badges**: Show prompt/completion/total tokens on each LLM span, with cumulative roll-up on parent spans
- **Tool call cards**: Display function name, arguments (formatted JSON), and return value side-by-side
- **Retrieval document table**: Show document scores, content previews, and metadata with sortable columns
- **Error highlighting**: Red status badges on error spans with expandable stack traces from exception events
- **Collapsible long content**: Truncate prompts/completions >500 characters with "Show more" toggle; use virtual scrolling for very long text

---

## Conclusion

This system requires three clearly bounded implementation efforts. **First**, the MongoDB `SpanExporter` (~200 lines of Python) that converts `ReadableSpan` objects to documents, reconstructing flattened OpenInference attributes into nested structures. The exporter runs on the `BatchSpanProcessor`'s background thread with zero impact on LLM latency. **Second**, the MongoDB schema with individual span documents, compound indexes on `(trace_id, start_time)` and `(is_root, start_time)`, and a 30-day TTL index. **Third**, a React/TypeScript UI with a virtualized waterfall timeline adapted from Jaeger's patterns and LLM-specific rendering adapted from Langfuse's patterns.

The two highest-risk technical decisions are handling the async LangGraph instrumentation bug (use synchronous `invoke()` or implement a span reassembly layer that groups spans by trace_id post-hoc) and managing the attribute flattening/reconstruction (write thorough unit tests against real span output from the instrumentor). Start with `ALWAYS_ON` sampling — LLM calls are expensive enough that you want 100% capture initially, adding `ParentBased(TraceIdRatioBased)` sampling only when exceeding ~1,000 traces/day.