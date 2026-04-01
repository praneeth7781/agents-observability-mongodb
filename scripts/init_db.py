"""Initialize MongoDB schema: create indexes on the spans collection.

Usage:
    python scripts/init_db.py

Reads MONGODB_URI and LLM_OBS_DB_NAME from environment or .env file.
"""

import os
import sys

sys.path.insert(
    0, os.path.join(os.path.dirname(__file__), "..", "packages", "exporter", "src")
)

from pymongo import MongoClient

from llm_obs_exporter.config import ExporterConfig
from llm_obs_exporter.schema import ensure_indexes


def main():
    config = ExporterConfig()
    client = MongoClient(config.connection_string)
    collection = client[config.database][config.collection]

    print(f"Creating indexes on {config.database}.{config.collection}...")
    ensure_indexes(collection)
    print("Done.")

    client.close()


if __name__ == "__main__":
    main()
