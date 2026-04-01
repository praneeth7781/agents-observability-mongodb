"""End-to-end demo: Instrument a LangChain LLM call with the MongoDB exporter.

Usage:
    export OPENAI_API_KEY=sk-...
    export MONGODB_URI=mongodb://localhost:27017
    python examples/langchain_example.py

This script:
1. Sets up the TracerProvider with BatchSpanProcessor -> MongoDBSpanExporter
2. Instruments LangChain via LangChainInstrumentor
3. Runs a simple LLM call
4. Flushes and shuts down cleanly
"""

import os
import sys

sys.path.insert(
    0, os.path.join(os.path.dirname(__file__), "..", "packages", "exporter", "src")
)

from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.sdk.resources import Resource
from openinference.instrumentation.langchain import LangChainInstrumentor

from llm_obs_exporter import MongoDBSpanExporter
from llm_obs_exporter.schema import ensure_indexes
from llm_obs_exporter.config import ExporterConfig


def main():
    # 1. Configure exporter
    config = ExporterConfig()
    exporter = MongoDBSpanExporter(config=config)

    # Ensure indexes exist
    from pymongo import MongoClient

    client = MongoClient(config.connection_string)
    ensure_indexes(client[config.database][config.collection])
    client.close()

    # 2. Set up OpenTelemetry
    resource = Resource.create({"service.name": "langchain-demo"})
    provider = TracerProvider(resource=resource)
    processor = BatchSpanProcessor(exporter)
    provider.add_span_processor(processor)
    trace.set_tracer_provider(provider)

    # 3. Instrument LangChain
    LangChainInstrumentor().instrument(tracer_provider=provider)

    # 4. Run a LangChain call
    from langchain_openai import ChatOpenAI
    from langchain_core.messages import HumanMessage

    llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.7)
    response = llm.invoke([HumanMessage(content="What is the capital of France? Reply in one sentence.")])
    print(f"Response: {response.content}")

    # 5. Flush and shutdown
    provider.force_flush()
    provider.shutdown()
    print("Traces exported to MongoDB successfully.")


if __name__ == "__main__":
    main()
