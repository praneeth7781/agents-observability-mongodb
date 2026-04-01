from pydantic_settings import BaseSettings


class APIConfig(BaseSettings):
    mongodb_uri: str = "mongodb://localhost:27017"
    db_name: str = "llm_traces"
    collection_name: str = "spans"
    api_port: int = 8080
    cors_origins: str = "http://localhost:5173"

    model_config = {"env_prefix": "LLM_OBS_", "env_file": ".env", "extra": "ignore"}
