import os


class ExporterConfig:
    def __init__(
        self,
        connection_string: str | None = None,
        database: str | None = None,
        collection: str | None = None,
        project_name: str | None = None,
    ):
        self.connection_string = connection_string or os.environ.get(
            "MONGODB_URI", "mongodb://localhost:27017"
        )
        self.database = database or os.environ.get("LLM_OBS_DB_NAME", "llm_traces")
        self.collection = collection or os.environ.get(
            "LLM_OBS_EXPORTER_COLLECTION", "spans"
        )
        self.project_name = project_name or os.environ.get(
            "LLM_OBS_PROJECT_NAME", "default"
        )
